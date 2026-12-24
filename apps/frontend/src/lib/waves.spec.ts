import assert from "node:assert/strict";
import test from "node:test";
import { areaKm2, contains, coverSentence, moveOutline, sizeSentence } from "./shapes";
import { degreesBetween, Point } from "./sphere";
import { WorldEvent } from "./types";
import { arrivals, fastMinutes, wavefronts, wavesNow } from "./waves";

const sp = { name: "São Paulo", latitude: -23.55, longitude: -46.63 };
const japan: WorldEvent = { id: "jp", kind: "quake", title: "", time: "2026-12-24T12:00:00Z", latitude: 38, longitude: 142, magnitude: 7, url: "" };
const start = Date.parse(japan.time);
const minutes = (time: number) => (time - start) / 60_000;

test("as ondas do Japão levam mais de uma hora até São Paulo", () => {
  const { fast, slow, near } = arrivals(japan, sp);
  assert.equal(minutes(fast), 20);
  assert.ok(minutes(slow) > 75 && minutes(slow) < 85, String(minutes(slow)));
  assert.equal(near, false);
  assert.equal(arrivals(japan, { latitude: 35.7, longitude: 139.7 }).near, true);
  assert.ok(Math.abs(fastMinutes(65) - 10.65) < 0.01);
});

test("só mostra ao vivo enquanto a onda ainda anda", () => {
  assert.equal(wavesNow([japan], start + 40 * 60_000), japan);
  assert.equal(wavesNow([japan], start + 100 * 60_000), undefined);
  assert.equal(wavesNow([{ ...japan, magnitude: 5 }], start + 60_000), undefined);
});

test("as frentes ficam na distância certa e não saltam no mapa", () => {
  const { fast, slow } = wavefronts(japan, 12.2);
  for (const [line, degrees] of [[fast!, 80], [slow!, 25]] as const) {
    line.forEach(([longitude, latitude], i) => {
      assert.ok(Math.abs(degreesBetween(japan, { longitude, latitude }) - degrees) < 0.6);
      if (i > 0) assert.ok(Math.abs(longitude - line[i - 1]![0]) < 180);
    });
  }
  assert.equal(wavefronts(japan, 30).fast, undefined);
  assert.deepEqual(wavefronts(japan, 0), { slow: undefined, fast: undefined });
});

const circle = (longitude: number, latitude: number, size: number): Point[] =>
  Array.from({ length: 40 }, (_, i) => [longitude + (size * Math.cos((i / 20) * Math.PI)) / Math.cos((latitude * Math.PI) / 180), latitude + size * Math.sin((i / 20) * Math.PI)]);

test("mudar de lugar não muda o tamanho", () => {
  const storm = circle(-149, 50, 2);
  const moved = moveOutline(storm, sp);
  assert.ok(Math.abs(areaKm2(moved) / areaKm2(storm) - 1) < 0.02);
  assert.ok(contains(moved, sp));
  assert.ok(!contains(storm, sp));
  assert.equal(coverSentence(moved, sp), "Aqui, cobriria São Paulo, Campinas, São José dos Campos, Sorocaba e mais 1 cidade grande.");
  assert.match(coverSentence(storm, sp), /^Aqui, não cobriria/);
});

test("compara a área com algo conhecido", () => {
  assert.equal(sizeSentence(511), "São 510 km², 34% da cidade de São Paulo.");
  assert.equal(sizeSentence(1500), "São 1.500 km², o tamanho da cidade de São Paulo.");
  assert.equal(sizeSentence(44_100), "São 44.000 km², mais ou menos a área do Rio de Janeiro.");
});
