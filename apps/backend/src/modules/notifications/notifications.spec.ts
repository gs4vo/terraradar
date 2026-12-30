import assert from "node:assert/strict";
import { mkdtemp, readFile, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { mock } from "node:test";
import { ConfigService } from "@nestjs/config";
import { AlertsService } from "../alerts/alerts.service";
import { AlertWithArea } from "../alerts/alerts.types";
import { ForecastService } from "../forecast/forecast.service";
import { Forecast } from "../forecast/forecast.types";
import { Launch } from "../space/launches";
import { SpaceService } from "../space/space.service";
import { WorldService } from "../world/world.service";
import { WorldEvent } from "../world/world.types";
import { launchMessage, Message, rainMessage, waveMessage } from "./messages";
import { isPushEndpoint, NotificationsService } from "./notifications.service";
import { SubscriptionsStore } from "./subscriptions.store";

const BRASILIA = -10_800;
const at = (local: string) => Date.parse(`${local}:00-03:00`);
// Os avisos de exemplo têm data: o relógio dos testes fica parado antes de eles vencerem.
mock.timers.enable({ apis: ["Date"], now: at("2026-12-24T02:00") });
const forecast = (chances: Record<number, number>) =>
  ({
    utcOffsetSeconds: BRASILIA,
    hours: Array.from({ length: 48 }, (_, i) => ({
      time: `2026-12-${24 + Math.floor(i / 24)}T${String(i % 24).padStart(2, "0")}:00`,
      rainChance: chances[i] ?? 5
    }))
  }) as unknown as Forecast;

test("mensagem de chuva traz o período de hoje", () => {
  const now = at("2026-12-24T07:05");
  assert.equal(rainMessage("Toledo", forecast({ 15: 45, 16: 70, 17: 62 }), now)?.body, "Chuva provável das 15h às 18h, com chance de até 70%.");
  assert.match(rainMessage("Toledo", forecast({ 22: 60, 23: 60 }), now)!.body, /das 22h à meia-noite/);
  assert.equal(rainMessage("Toledo", forecast({ 3: 90, 16: 45, 30: 90 }), now), null);
});

test("só serviços de notificação conhecidos são aceitos", () => {
  assert.equal(isPushEndpoint("https://fcm.googleapis.com/fcm/send/abc"), true);
  assert.equal(isPushEndpoint("https://web.push.apple.com/abc"), true);
  for (const bad of ["https://exemplo.com/x", "http://fcm.googleapis.com/x", "https://fcm.googleapis.com.exemplo.com/x", "https://fcm.googleapis.com:8443/x", "https://redis/x", "x"]) {
    assert.equal(isPushEndpoint(bad), false, bad);
  }
});

class Recorder extends NotificationsService {
  sent: Message[] = [];
  works = true;
  protected override async send(_: unknown, message: Message): Promise<boolean> {
    if (this.works) this.sent.push(message);
    return this.works;
  }
}

const alert = (id: string, level: 1 | 2 | 3): AlertWithArea => ({
  id, level, title: "Tempestade", starts: "2026-12-24T00:00:00-03:00", ends: "2026-12-26T18:00:00-03:00", risks: [], advice: [],
  polygons: [[[[-60, -30], [-40, -30], [-40, -10], [-60, -10], [-60, -30]]]]
});

async function setup() {
  const dir = await mkdtemp(join(tmpdir(), "terraradar-"));
  const config = { get: (key: string) => (key === "DATA_DIR" ? dir : undefined) } as unknown as ConfigService;
  const store = new SubscriptionsStore(config);
  const alerts: AlertWithArea[] = [];
  const quakes: WorldEvent[] = [];
  const launches: Launch[] = [];
  const service = new Recorder(
    store,
    { getForecast: async () => forecast({ 16: 80 }) } as unknown as ForecastService,
    { all: () => ({ updatedAt: null, alerts }) } as unknown as AlertsService,
    { quakes: () => quakes } as unknown as WorldService,
    { getLaunches: async () => launches } as unknown as SpaceService,
    config
  );
  const subscribe = (more: { launches?: string[] } = {}) =>
    service.subscribe({
      endpoint: "https://fcm.googleapis.com/fcm/send/abc",
      keys: { p256dh: "p", auth: "a" },
      city: { name: "Toledo", latitude: -24.713, longitude: -53.743 },
      rain: true,
      alerts: true,
      ...more
    });
  return { dir, config, store, alerts, quakes, launches, service, subscribe };
}

test("chuva é avisada uma vez por dia, de manhã, e tenta de novo se o envio falhar", async () => {
  const { service, subscribe } = await setup();
  await subscribe();
  service.sent = [];
  await service.check(at("2026-12-24T06:50"));
  assert.equal(service.sent.length, 0);
  service.works = false;
  await service.check(at("2026-12-24T07:00"));
  service.works = true;
  await service.check(at("2026-12-24T07:05"));
  await service.check(at("2026-12-24T07:10"));
  assert.deepEqual(service.sent.map(({ title }) => title), ["Vai chover hoje em Toledo"]);
});

test("aviso novo é enviado uma vez; amarelo não, e de madrugada só o mais grave", async () => {
  const { service, subscribe, alerts } = await setup();
  alerts.push(alert("antigo", 3));
  await subscribe();
  service.sent = [];
  alerts.push(alert("amarelo", 1), alert("laranja", 2));
  await service.check(at("2026-12-24T03:00"));
  assert.equal(service.sent.length, 0);
  alerts.push(alert("vermelho", 3));
  await service.check(at("2026-12-24T03:05"));
  await service.check(at("2026-12-24T15:00"));
  assert.equal(service.sent.length, 1);
  assert.equal(service.sent[0]!.title, "Grande perigo em Toledo: tempestade");
  assert.match(service.sent[0]!.body, /^Até dia 26, 18h\. E mais 1 aviso\./);
});

test("inscrições e chaves sobrevivem a uma reinicialização, em arquivo privado", async () => {
  const { dir, config, store, service, subscribe } = await setup();
  await subscribe();
  const again = new SubscriptionsStore(config);
  await again.load();
  assert.equal(again.getKeys().publicKey, store.getKeys().publicKey);
  assert.deepEqual(again.all()[0]?.city, { name: "Toledo", latitude: -24.71, longitude: -53.74 });
  assert.equal((await stat(join(dir, "notifications.json"))).mode & 0o777, 0o600);
  await service.unsubscribe("https://fcm.googleapis.com/fcm/send/abc");
  assert.equal((JSON.parse(await readFile(join(dir, "notifications.json"), "utf8")) as { subscriptions: unknown[] }).subscriptions.length, 0);
});

const japan = (change: Partial<WorldEvent> = {}): WorldEvent => ({
  id: "jp", kind: "quake", title: "Terremoto", place: "Japão", time: "2026-12-24T15:00:00Z", latitude: 38, longitude: 142, magnitude: 7.1, url: "", ...change
});

test("avisa antes de as ondas passarem, só dos terremotos fortes e distantes", () => {
  const city = { name: "São Paulo", latitude: -23.55, longitude: -46.63 };
  const now = Date.parse("2026-12-24T15:30:00Z");
  const message = waveMessage(city, [japan({ id: "fraco", magnitude: 5.9 }), japan()], now)!;
  assert.equal(message.quake, "jp");
  const minutes = Number(/uns (\d+) minutos/.exec(message.body)![1]);
  assert.ok(minutes > 40 && minutes < 58, String(minutes));
  assert.equal(waveMessage(city, [japan()], Date.parse("2026-12-24T16:25:00Z")), null);
  assert.equal(waveMessage(city, [japan({ latitude: -30, longitude: -60 })], Date.parse("2026-12-24T15:01:00Z")), null);
});

test("cada terremoto é avisado uma vez, e só a quem pediu", async () => {
  const { service, subscribe, store, quakes } = await setup();
  await subscribe();
  quakes.push(japan());
  service.sent = [];
  const now = Date.parse("2026-12-24T15:30:00Z");
  await service.check(now);
  assert.equal(service.sent.filter(({ tag }) => tag === "ondas").length, 0);
  store.all()[0]!.waves = true;
  await service.check(now);
  await service.check(now + 300_000);
  assert.equal(service.sent.filter(({ tag }) => tag === "ondas").length, 1);
});

const falcon = (change: Partial<Launch> = {}): Launch => ({
  id: "f9", rocket: "Falcon 9", mission: "Starlink", about: "", company: "SpaceX", place: "Cabo Canaveral, Flórida", latitude: 28.5, longitude: -80.6,
  time: "2026-12-24T18:00:00.000Z", precision: "time", status: "go", ...change
});

test("o foguete é avisado perto da hora, e o adiamento só quando já está próximo", () => {
  const reminder = { id: "f9", time: "2026-12-24T18:00:00.000Z" };
  const at = (time: string) => Date.parse(time);
  assert.equal(launchMessage(reminder, falcon(), at("2026-12-24T17:30:00Z"), BRASILIA).message, undefined);
  const soon = launchMessage(reminder, falcon(), at("2026-12-24T17:48:00Z"), BRASILIA);
  assert.equal(soon.message?.title, "O foguete sobe em 12 minutos");
  assert.equal(soon.message?.url, "/mundo?foguete=f9");
  assert.equal(launchMessage(soon.reminder!, falcon(), at("2026-12-24T17:53:00Z"), BRASILIA).message, undefined);

  const late = launchMessage(soon.reminder!, falcon({ time: "2026-12-25T18:30:00.000Z" }), at("2026-12-24T17:55:00Z"), BRASILIA);
  assert.match(late.message!.body, /Agora é dia 25\/12, às 15h30/);
  assert.equal(late.reminder?.told, false);
  const far = launchMessage({ id: "f9", time: "2027-01-20T18:00:00.000Z" }, falcon({ time: "2027-01-22T18:00:00.000Z" }), at("2026-12-24T17:55:00Z"), BRASILIA);
  assert.equal(far.message, undefined);
  assert.equal(far.reminder?.time, "2027-01-22T18:00:00.000Z");

  assert.equal(launchMessage(reminder, falcon({ status: "hold" }), at("2026-12-24T17:50:00Z"), BRASILIA).message, undefined);
  assert.equal(launchMessage(reminder, falcon({ precision: "hour" }), at("2026-12-24T17:50:00Z"), BRASILIA).message, undefined);
  assert.deepEqual(launchMessage(reminder, falcon({ status: "success" }), at("2026-12-24T18:20:00Z"), BRASILIA), {});
  assert.equal(launchMessage(reminder, undefined, at("2026-12-27T18:20:00Z"), BRASILIA).reminder, undefined);
});

test("o lembrete de foguete fica guardado, sai uma vez, e um app antigo não o apaga", async () => {
  const { service, subscribe, store, launches } = await setup();
  launches.push(falcon());
  await subscribe({ launches: ["f9"] });
  await subscribe();
  assert.deepEqual(store.all()[0]?.launches?.map(({ id }) => id), ["f9"]);
  service.sent = [];
  const rockets = () => service.sent.filter(({ tag }) => tag.startsWith("foguete"));
  service.works = false;
  await service.check(Date.parse("2026-12-24T17:46:00Z"));
  service.works = true;
  await service.check(Date.parse("2026-12-24T17:50:00Z"));
  await service.check(Date.parse("2026-12-24T17:55:00Z"));
  assert.equal(rockets().length, 1);
  await subscribe({ launches: [] });
  assert.deepEqual(store.all()[0]?.launches, []);
});
