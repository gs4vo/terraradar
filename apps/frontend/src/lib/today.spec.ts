import assert from "node:assert/strict";
import test from "node:test";
import { distanceKm, storiesOf } from "./today";
import { City, WorldEvent } from "./types";

const NOW = Date.parse("2026-12-24T15:00:00Z");
const city = { id: "1", name: "Toledo", latitude: -24.71, longitude: -53.74 } as City;
const event = (change: Partial<WorldEvent>): WorldEvent => ({
  id: "q1", kind: "quake", title: "Terremoto", place: "Chile", time: "2026-12-24T10:00:00Z", latitude: 0, longitude: 100, url: "", ...change
});

test("escolhe o que mais importa no dia, sem repetir eventos", () => {
  const stories = storiesOf({
    city,
    now: NOW,
    events: [
      event({ id: "old", magnitude: 7.1, time: "2026-12-20T00:00:00Z" }),
      event({ id: "big", magnitude: 5.9, depthKm: 10 }),
      event({ id: "small", magnitude: 4.2 }),
      event({ id: "f1", kind: "flood", place: "Itália", level: 1, starts: "2026-12-20T00:00:00Z" }),
      event({ id: "f2", kind: "flood", place: "Brasil", level: 1, starts: "2026-10-01T00:00:00Z", latitude: -19, longitude: -42 }),
      event({ id: "f3", kind: "flood", place: "Paraguai", level: 1, starts: "2026-12-01T00:00:00Z", latitude: -26, longitude: -56 }),
      event({ id: "s1", kind: "storm", ended: true, windKmh: 200 })
    ]
  });
  assert.deepEqual(stories.map(({ id }) => id), ["intro", "big", "f2", "f3", "sky"]);
  assert.equal(stories[1]!.title, "Magnitude 5,9");
  assert.match(stories[0]!.text, /^2 terremotos nas últimas 24 horas e 3 enchentes\./);
  assert.match(stories[2]!.text, /mais 2 enchentes registradas/);
  assert.match(stories[3]!.text, /Paraguai\. A cerca de 270 km de você/);
});

test("um dia sem nada ainda tem começo e céu", () => {
  const stories = storiesOf({ city, now: NOW, events: [] });
  assert.deepEqual(stories.map(({ id }) => id), ["intro", "sky"]);
  assert.match(stories[0]!.text, /dia calmo/);
});

test("distância entre cidades", () => {
  const km = distanceKm({ latitude: -23.55, longitude: -46.63 }, { latitude: -22.91, longitude: -43.18 });
  assert.ok(Math.abs(km - 360) < 5);
});

test("o asteroide só entra quando passa nos próximos dois dias", () => {
  const now = Date.parse("2026-12-26T21:00:00Z");
  const rock = (hours: number) => ({ name: "2026 YP", time: new Date(now + hours * 3_600_000).toISOString(), km: 543_000, from: 3, to: 8, speedKmh: 30_000 });
  const ids = (hours: number) => storiesOf({ events: [], city: { id: "x", name: "X", latitude: -10, longitude: -50 }, now, asteroids: [rock(hours)] }).map(({ id }) => id);
  assert.ok(ids(13).includes("asteroid"));
  assert.ok(!ids(-1).includes("asteroid"));
  assert.ok(!ids(60).includes("asteroid"));
});
