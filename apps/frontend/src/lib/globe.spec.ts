import assert from "node:assert/strict";
import test from "node:test";
import { eventsNear } from "./nearby";
import { shapeOf } from "./shapes";
import { eventsAt, PastEvent } from "./history";
import { windAt, WindField } from "./wind";

const DAY = 86_400_000;
const START = Date.UTC(2026, 11, 1);
const event = (id: string, kind: PastEvent["kind"], days: number, change: Partial<PastEvent> = {}): PastEvent => ({
  id, kind, title: id, time: new Date(START + days * DAY).toISOString(), latitude: 0, longitude: 0, url: "", ...change
});

test("voltar no tempo mostra só o que acontecia naquele momento", () => {
  const events = [
    event("tremor", "quake", 3),
    event("ciclone", "storm", 6, { ended: true, times: [4, 5, 6].map((day) => START + day * DAY), track: [[10, 1], [20, 2], [30, 3]] })
  ];
  const ids = (day: number) => eventsAt(events, START + day * DAY).map(({ id }) => id);
  assert.deepEqual(ids(2.9), []);
  assert.deepEqual(ids(3.5), ["tremor"]);
  assert.deepEqual(ids(4.5), ["tremor", "ciclone"]);
  assert.deepEqual(ids(8), []);
  const [storm] = eventsAt(events, START + 5.5 * DAY);
  assert.deepEqual([storm?.longitude, storm?.latitude, storm?.track?.length, storm?.ended], [20, 2, 2, false]);
});

test("o vento entre dois pontos da grade é a média, inclusive na emenda do mapa", () => {
  // 4 colunas de 90 graus e 3 linhas: polo norte, equador e polo sul.
  const field: WindField = { time: 0, step: 90, columns: 4, rows: 3, east: [0, 0, 0, 0, 10, 20, 30, 40, 0, 0, 0, 0], north: new Array<number>(12).fill(-6) };
  assert.deepEqual(windAt(field, { latitude: 0, longitude: 0 }), [10, -6]);
  assert.equal(windAt(field, { latitude: 0, longitude: 45 })[0], 15);
  assert.equal(windAt(field, { latitude: 0, longitude: -45 })[0], 25);
  assert.equal(windAt(field, { latitude: 45, longitude: 90 })[0], 10);
  assert.ok(Number.isFinite(windAt(field, { latitude: -90, longitude: 180 })[0]));
});

test("perto de um lugar entram os eventos até 500 km e o aviso que cobre o ponto; sem nada, o mais próximo", () => {
  const place = { latitude: 0, longitude: 0 };
  const alert = event("aviso", "alert", 0, { area: [[[[-1, -1], [1, -1], [1, 1], [-1, 1]]]] });
  const list = [event("longe", "quake", 0, { longitude: 60 }), event("perto", "quake", 0, { longitude: 2 }), alert];
  assert.deepEqual(eventsNear(place, list, START + DAY).map(({ event: { id }, km }) => [id, km && Math.round(km)]), [["aviso", undefined], ["perto", 222]]);
  assert.deepEqual(eventsNear({ latitude: 0, longitude: 100 }, list, START + DAY).map(({ event: { id } }) => id), ["longe"]);
  assert.deepEqual(eventsNear(place, [], START), []);
});

test("o contorno vai para o evento do mesmo tipo no mesmo lugar", () => {
  const shape = (id: string, kind: "storm" | "fire", x: number) => ({
    id, kind, title: id, time: "", url: "", outline: [[x - 1, -1], [x + 1, -1], [x + 1, 1], [x - 1, 1]] as Array<[number, number]>
  });
  const shapes = [shape("a", "fire", 0), shape("b", "storm", 3), shape("c", "storm", 90)];
  assert.equal(shapeOf(event("x", "storm", 0), shapes)?.id, "b");
  assert.equal(shapeOf(event("x", "storm", 0, { longitude: 50 }), shapes), undefined);
  assert.equal(shapeOf(event("x", "quake", 0), shapes), undefined);
});
