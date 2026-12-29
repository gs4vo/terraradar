import assert from "node:assert/strict";
import test from "node:test";
import { heatOf, nearestBeach, recolor, seaColor } from "./sea";

test("lê a temperatura nas cores da NASA", () => {
  assert.equal(heatOf([69, 1, 53]), 0);
  assert.equal(heatOf([130, 10, 0]), 1);
  assert.ok(Math.abs(heatOf([255, 185, 0]) - 0.74) < 0.001);
});

test("troca as cores e respeita a transparência", () => {
  const pixels = new Uint8ClampedArray([130, 10, 0, 255, 9, 9, 9, 0]);
  recolor(pixels);
  assert.deepEqual([...pixels], [204, 41, 77, 255, 9, 9, 9, 0]);
  assert.equal(seaColor(32), "rgb(204, 41, 77)");
  assert.equal(seaColor(50), seaColor(32));
  assert.equal(seaColor(-3), "rgb(13, 18, 56)");
});

test("acha a praia mais perto", () => {
  const beach = (name: string, latitude: number, longitude: number) => ({ name, place: "", latitude, longitude, celsius: 25 });
  const found = nearestBeach([beach("Copacabana", -22.98, -43.18), beach("Santos", -23.98, -46.31)], { latitude: -23.55, longitude: -46.63 });
  assert.equal(found?.beach.name, "Santos");
  assert.equal(nearestBeach([], { latitude: 0, longitude: 0 }), undefined);
});
