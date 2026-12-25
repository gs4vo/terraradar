import assert from "node:assert/strict";
import test from "node:test";
import { around, Bolt, DELAY, HISTORY, merge } from "./lightning";

const NOW = Date.parse("2026-12-25T03:00:00Z");
const MINUTE = 60_000;
const bolt = (longitude: number, minutesAgo: number): Bolt => ({ latitude: 0, longitude, time: NOW - minutesAgo * MINUTE });

test("junta os raios novos sem repetir e esquece os antigos", () => {
  const first = merge(undefined, { now: NOW, frames: [{ at: NOW - 40_000, flashes: [-4663, -2355, 5, -5120, -3000, 1] }] }, NOW - 5000);
  assert.equal(first.skew, 5000);
  assert.deepEqual(first.bolts.map(({ time }) => NOW - time), [39_000, 35_000]);
  assert.equal(first.bolts[1]!.latitude, -23.55);

  const again = merge(first, { now: NOW, frames: [{ at: NOW - 40_000, flashes: [0, 0, 0] }, { at: NOW - 20_000, flashes: [100, 100, 0] }] }, NOW);
  assert.equal(again.bolts.length, 3);
  assert.equal(merge(again, { now: NOW + HISTORY + DELAY, frames: [] }, NOW).bolts.length, 0);
});

test("acha o raio mais perto dos últimos minutos", () => {
  const found = around([bolt(0.1, 9), bolt(0.5, 2), bolt(1, 1), bolt(0.2, -1)], { latitude: 0, longitude: 0 }, NOW);
  assert.equal(Math.round(found.nearest!.km), 56);
  assert.equal(found.count, 3);
  assert.equal(found.trend, undefined);
  assert.deepEqual(around([], { latitude: 0, longitude: 0 }, NOW), { nearest: undefined, count: 0, trend: undefined });
});

test("diz se a tempestade se aproxima ou se afasta", () => {
  const storm = (before: number, after: number) => [...Array.from({ length: 6 }, () => bolt(before, 12)), ...Array.from({ length: 6 }, () => bolt(after, 2))];
  const trend = (before: number, after: number) => around(storm(before, after), { latitude: 0, longitude: 0 }, NOW).trend;
  assert.equal(trend(1, 0.5), "closer");
  assert.equal(trend(0.5, 1), "away");
  assert.equal(trend(0.5, 0.51), undefined);
});
