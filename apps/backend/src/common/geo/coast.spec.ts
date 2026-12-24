import assert from "node:assert/strict";
import test from "node:test";
import { distanceKm, distanceToCoastKm } from "./coast";

test("cidades de praia ficam perto do litoral", () => {
  for (const [lat, lon] of [[-22.91, -43.17], [-8.05, -34.88], [-3.73, -38.52], [-27.6, -48.55], [38.72, -9.14]] as const) {
    assert.ok(distanceToCoastKm(lat, lon) <= 15, `${lat},${lon}: ${distanceToCoastKm(lat, lon)}`);
  }
});

test("cidades do interior ficam longe do litoral", () => {
  for (const [lat, lon] of [[-23.55, -46.63], [-15.79, -47.88], [-3.1, -60.02], [-15.6, -56.1], [48.85, 2.35]] as const) {
    assert.ok(distanceToCoastKm(lat, lon) > 25, `${lat},${lon}: ${distanceToCoastKm(lat, lon)}`);
  }
});

test("distanceKm mede São Paulo ao Rio em cerca de 360 km", () => {
  assert.ok(Math.abs(distanceKm(-23.55, -46.63, -22.91, -43.17) - 360) < 10);
});
