import assert from "node:assert/strict";
import test from "node:test";
import { isNight, sunEvent } from "../world/night";
import { bestFirst, CAMERA_FILTERS, CAMERAS, matches, surprise } from "./cameras";

const NOON = Date.parse("2026-12-24T15:00:00Z");

test("a seleção de câmeras está completa e sem repetição", () => {
  assert.equal(new Set(CAMERAS.map(({ id }) => id)).size, CAMERAS.length);
  assert.equal(new Set(CAMERAS.map(({ player }) => player)).size, CAMERAS.length);
  for (const camera of CAMERAS) {
    assert.ok(Math.abs(camera.latitude) <= 90 && Math.abs(camera.longitude) <= 180, camera.id);
    assert.ok(camera.title && camera.place && camera.credit, camera.id);
    assert.match(camera.player, /embed\/([\w-]{11}\?|live_stream\?channel=UC[\w-]{22}&)/, camera.id);
  }
  // O filtro do sol depende da hora.
  for (const [filter] of CAMERA_FILTERS) assert.ok(filter === "sun" || CAMERAS.some((camera) => matches(camera, filter, NOON)), filter);
});

test("a câmera surpresa nunca repete a atual", () => {
  const two = CAMERAS.slice(0, 2);
  assert.equal(surprise(two, NOON, two[0]!.id, 0.99), two[1]);
  assert.equal(surprise(two, NOON, two[1]!.id, 0), two[0]);
  assert.equal(surprise([], NOON), undefined);
});

test("mostra primeiro onde há o que ver agora", () => {
  const only = (...ids: string[]) => CAMERAS.filter(({ id }) => ids.includes(id));
  const order = bestFirst(only("fuji", "santos", "tromso"), NOON).map(({ id }) => id);
  assert.equal(order.at(-1), "fuji");
  assert.deepEqual(surprise(only("fuji", "santos"), NOON, undefined, 0)?.id, "santos");
});

test("sabe onde é noite", () => {
  assert.equal(isNight(-23.5, -46.6, NOON), false);
  assert.equal(isNight(35.7, 139.7, NOON), true);
  assert.equal(isNight(69.6, 18.9, NOON), true);
});

test("sabe onde o sol está nascendo ou se pondo", () => {
  // Em São Paulo, no fim de dezembro: nasce perto de 5h20 e se põe perto de 18h55.
  assert.equal(sunEvent(-23.55, -46.63, Date.parse("2026-12-24T08:20:00Z")), "rising");
  assert.equal(sunEvent(-23.55, -46.63, Date.parse("2026-12-24T21:55:00Z")), "setting");
  assert.equal(sunEvent(-23.55, -46.63, NOON), undefined);
  // Em Tromsø o sol não nasce em dezembro, por mais perto que chegue do horizonte.
  for (let hour = 0; hour < 24; hour++) assert.equal(sunEvent(69.65, 18.96, NOON + hour * 3_600_000), undefined);
});
