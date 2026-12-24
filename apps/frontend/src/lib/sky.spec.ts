import assert from "node:assert/strict";
import test from "node:test";
import { moonAt, moonPath } from "./moon";
import { toRadar } from "./radar";
import { passSentence } from "./station";
import { HourForecast } from "./types";

test("fases da lua batem com o calendário", () => {
  const phase = (iso: string) => moonAt(Date.parse(iso));
  assert.equal(phase("2024-04-08T18:21:00Z").name, "Lua nova");
  assert.ok(phase("2024-04-08T18:21:00Z").lit < 0.002);
  assert.equal(phase("2024-04-15T19:13:00Z").name, "Quarto crescente");
  assert.ok(Math.abs(phase("2024-04-15T19:13:00Z").lit - 0.5) < 0.01);
  assert.ok(phase("2024-04-23T23:49:00Z").lit > 0.998);
  assert.equal(phase("2024-05-01T11:27:00Z").name, "Quarto minguante");
  assert.equal(phase("2024-04-12T00:00:00Z").waxing, true);
});

test("a lua crescente brilha à esquerda no hemisfério sul", () => {
  const moon = { name: "", lit: 0.25, waxing: true };
  assert.match(moonPath(moon, false, 10), /^M0 -10A10 10 0 0 1 0 10A5\.00 10 0 0 0/);
  assert.match(moonPath(moon, true, 10), /^M0 -10A10 10 0 0 0 0 10A5\.00 10 0 0 1/);
});

test("passagem da estação no relógio da cidade", () => {
  const pass = { starts: "2026-12-26T23:36:58Z", ends: "2026-12-26T23:39:58Z", height: 63, from: "sudoeste", to: "sul" };
  const hours = [{ time: "2026-12-26T20:00", cloudCover: 90 } as HourForecast];
  const text = passSentence(pass, { utcOffsetSeconds: -10_800, hours }, Date.parse("2026-12-25T15:00:00Z"));
  assert.match(text, /^Passa amanhã às 20h36, por 3 min/);
  assert.match(text, /sudoeste e chega à metade.*nublado\.$/);
});

test("radar: a imagem mais recente entra sempre, de 30 em 30 minutos", () => {
  const past = Array.from({ length: 13 }, (_, i) => ({ time: 1000 + i * 600, path: `/p${i}` }));
  const { frames } = toRadar({ host: "https://x", radar: { past } });
  assert.deepEqual(frames.map(({ time }) => (time / 1000 - 1000) / 600), [0, 3, 6, 9, 12]);
  assert.equal(frames[4]!.tiles, "https://x/p12/512/{z}/{x}/{y}/2/1_1.png");
  assert.throws(() => toRadar({}));
});
