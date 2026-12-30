import assert from "node:assert/strict";
import test from "node:test";
import { CAMERAS, looksDark, STATION_CAMERAS } from "./cameras";
import { bySite, countdown, Launch, launchWhen, onAir, padCameras, sortLaunches, talksByCraft, upText } from "./space";

const NOW = Date.parse("2027-01-03T15:00:00Z");
const launch = (change: Partial<Launch> = {}): Launch => ({
  id: "a", rocket: "Falcon 9", mission: "Teste", about: "", company: "SpaceX", place: "Cabo Canaveral, Flórida",
  latitude: 28.56, longitude: -80.577, time: "2027-01-04T18:30:00Z", precision: "time", status: "go", ...change
});

test("só mostra a hora do foguete quando ela está marcada", () => {
  assert.match(launchWhen(launch(), NOW), /^Amanhã às \d+h30$/);
  assert.match(launchWhen(launch({ precision: "hour" }), NOW), /^Amanhã, por volta das \d+h$/);
  assert.equal(launchWhen(launch({ precision: "day", time: "2027-01-07T00:00:00Z" }), NOW), "7 de janeiro, sem hora marcada");
  assert.equal(launchWhen(launch({ precision: "month", time: "2027-01-31T00:00:00Z" }), NOW), "Em janeiro, sem dia marcado");
  assert.equal(launchWhen(launch({ precision: "later" }), NOW), "Ainda sem data");
});

test("a contagem some sem hora certa, parada ou depois de subir", () => {
  assert.deepEqual(countdown(launch(), NOW), [[1, "dias"], [3, "horas"], [30, "min"], [0, "seg"]]);
  assert.equal(countdown(launch({ time: "2027-01-03T15:00:05Z" }), NOW)?.length, 3);
  for (const change of [{ precision: "hour" }, { status: "hold" }, { time: "2027-01-03T14:59:00Z" }] as const) assert.equal(countdown(launch(change), NOW), undefined);
});

test("o vídeo oficial só aparece perto da hora", () => {
  assert.equal(onAir(launch({ video: "x" }), NOW), false);
  assert.equal(onAir(launch({ video: "x", time: "2027-01-03T15:30:00Z" }), NOW), true);
  assert.equal(onAir(launch({ time: "2027-01-03T15:30:00Z" }), NOW), false);
});

test("os que já subiram vão para o fim, e cada base tem um ponto no globo", () => {
  const list = [launch({ id: "foi", status: "success", time: "2027-01-02T00:00:00Z" }), launch({ id: "depois", time: "2027-01-09T00:00:00Z" }), launch({ id: "antes" }), launch({ id: "china", latitude: 40, longitude: 100 })];
  const sorted = sortLaunches(list);
  assert.equal(sorted[0]?.id, "antes");
  assert.equal(sorted.at(-1)?.id, "foi");
  assert.deepEqual(bySite(sorted).map(({ id }) => id), ["antes", "china"]);
  assert.ok(bySite(sorted, "depois").some(({ id }) => id === "depois"));
});

test("a base do foguete encontra as câmeras dela", () => {
  assert.ok(padCameras(launch(), CAMERAS).length >= 2);
  assert.equal(padCameras({ latitude: 40, longitude: 100 }, CAMERAS).length, 0);
});

test("as câmeras em órbita não têm noite nem lugar, e só uma aparece na lista geral", () => {
  assert.equal(STATION_CAMERAS.length, 3);
  assert.equal(CAMERAS.filter(({ orbit }) => orbit).length, 1);
  assert.ok(STATION_CAMERAS.every((camera) => !looksDark(camera, NOW)));
});

test("junta as antenas que ouvem a mesma nave", () => {
  const talk = { craft: "Voyager 2", about: "", receiving: false, sending: false };
  assert.deepEqual(talksByCraft({ talks: [{ ...talk, dish: "43", receiving: true }, { ...talk, dish: "35", sending: true }] }), [{ craft: "Voyager 2", about: "", dishes: ["43", "35"], receiving: true, sending: true }]);
  assert.equal(upText("2027-01-01T15:00:00Z", NOW), "Há 2 dias lá");
  assert.equal(upText(undefined, NOW), undefined);
});
