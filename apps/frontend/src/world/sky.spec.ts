import assert from "node:assert/strict";
import test from "node:test";
import { nextLap, stationAt } from "../lib/station";
import { Aurora, StationPoint, WorldEvent } from "../lib/types";
import { isInPeriod, sortEvents, stamp, subtitle } from "../lib/worldEvents";
import { chanceAt, darkness } from "./aurora";
import { sunAt } from "./night";

const MINUTE = 60_000;
const at = (minutes: number, longitude: number, latitude: number): StationPoint => ({
  time: minutes * MINUTE, longitude, latitude, altitudeKm: 400 + minutes, speedKmh: 27_600
});

test("a estação anda entre dois pontos, inclusive na linha de data", () => {
  const points = [at(0, 170, 0), at(4, -170, 0), at(8, -150, 0)];
  const middle = stationAt(points, 2 * MINUTE)!;
  assert.ok(Math.abs(Math.abs(middle.longitude) - 180) < 1e-6);
  assert.equal(middle.altitudeKm, 402);
  assert.equal(stationAt(points, -1), undefined);
  assert.equal(stationAt(points, 9 * MINUTE), undefined);
  const path = nextLap(points, 0);
  path.slice(1).forEach(([x], i) => assert.ok(Math.abs(x - path[i]![0]) < 10));
});

test("aurora só aparece no escuro", () => {
  const december = sunAt(Date.parse("2026-12-24T01:00:00Z"));
  assert.equal(darkness(-150, 70, december) > 0, true);
  assert.equal(darkness(0, -85, december), 0);
  const aurora: Aurora = { time: "", solarStorm: 0, columns: 120, north: Array(6000).fill(30), south: Array(6000).fill(0) };
  assert.equal(chanceAt(aurora, 179.9, 65.4), 30);
  assert.equal(chanceAt(aurora, 0, -65), 0);
  assert.equal(chanceAt(aurora, 0, 10), 0);
});

const NOW = Date.parse("2026-12-23T22:00:00Z");
const alert = (starts: string, ends: string, level: 1 | 2 | 3): WorldEvent => ({
  id: starts + level, kind: "alert", title: "Tempestade", time: new Date(starts).toISOString(), starts, ends, level,
  latitude: 0, longitude: 0, url: ""
});

test("avisos valem para agora e para os próximos dias", () => {
  const today = alert("2026-12-23T09:00:00-03:00", "2026-12-23T23:59:00-03:00", 1);
  const later = alert("2026-12-26T00:00:00-03:00", "2026-12-26T23:59:00-03:00", 3);
  assert.equal(isInPeriod(today, 1, NOW), true);
  assert.equal(isInPeriod(later, 1, NOW), false);
  assert.equal(isInPeriod(later, 7, NOW), true);
  assert.equal(isInPeriod(today, 7, NOW + 86_400_000), false);
  assert.deepEqual(sortEvents([later, today], NOW), [today, later]);
  assert.equal(stamp(today, NOW), "Até hoje, 23h59");
  assert.equal(subtitle(later), "Grande perigo");
});
