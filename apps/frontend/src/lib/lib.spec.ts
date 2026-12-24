import assert from "node:assert/strict";
import test from "node:test";
import { rankActivities } from "./activities";
import { defaultCity } from "./cities";
import { makeForecast } from "./fixtures";
import { alignForecast, dayLabel, dayRainSentence, rainSentence } from "./forecast";
import { WorldEvent } from "./types";
import { ago, facts, isInPeriod, sortEvents } from "./worldEvents";

const at = (utc: string) => Date.parse(utc);

test("previsão guardada descarta as horas que passaram, no relógio do lugar", () => {
  const aligned = alignForecast(makeForecast(), at("2026-12-23T13:40:00Z"))!;
  assert.equal(aligned.hours[0]!.time, "2026-12-23T10:00");
  assert.equal(aligned.now.time, "2026-12-23T10:00");
  assert.equal(aligned.days.length, 7);
});

test("a medição atual vale enquanto a hora é a mesma", () => {
  assert.equal(alignForecast(makeForecast(), at("2026-12-23T03:50:00Z"))!.now.time, "2026-12-23T00:15");
});

test("previsão velha demais não é mostrada", () => {
  assert.equal(alignForecast(makeForecast(), at("2026-12-25T12:00:00Z")), null);
});

test("frase da chuva", () => {
  const dry = makeForecast();
  assert.equal(rainSentence(dry.hours.slice(0, 24), dry.now), "Sem chuva prevista em 24 h.");

  const wet = makeForecast((_, index) => (index === 15 ? { rainChance: 80, code: 61 } : {}));
  assert.equal(rainSentence(wet.hours.slice(0, 24), wet.now), "Chuva provável hoje às 15h.");

  const raining = makeForecast((_, index) => (index < 3 ? { rainChance: 90, code: 63 } : {}));
  assert.equal(rainSentence(raining.hours.slice(0, 24), raining.now), "Deve parar hoje às 3h.");
});

test("horas de chuva de um dia", () => {
  const sentence = (chance: (hour: number) => number, from = 0) =>
    dayRainSentence(makeForecast((_, index) => ({ rainChance: chance(index) })).hours.slice(from, 24));
  assert.equal(sentence(() => 5), "Sem chuva prevista.");
  assert.equal(sentence((h) => (h === 15 ? 35 : 0)), "Chuva pouco provável. Maior chance às 15h, de 35%.");
  assert.equal(sentence((h) => (h >= 14 && h < 18 ? 70 : 0)), "Chuva provável das 14h às 18h.");
  assert.equal(sentence((h) => ({ 16: 46, 17: 51, 18: 49, 19: 37 })[h] ?? 0), "Chuva provável das 16h às 19h.");
  assert.equal(sentence((h) => (h < 3 || h >= 21 ? 70 : 0)), "Chuva provável das 0h às 3h e das 21h à meia-noite.");
  assert.equal(sentence((h) => (h % 6 === 0 ? 70 : 0)), "Chuva provável das 0h às 1h e das 6h às 7h, e de novo mais tarde.");
  assert.equal(sentence(() => 90), "Chuva provável o dia todo.");
  assert.equal(sentence(() => 90, 20), "Chuva provável até o fim do dia.");
});

test("nome do dia", () => {
  assert.equal(dayLabel("2026-12-23T10:00", "2026-12-23T00:00"), "Hoje");
  assert.equal(dayLabel("2027-01-01", "2026-12-31"), "Amanhã");
  assert.equal(dayLabel("2026-12-26", "2026-12-23"), "Sáb");
});

test("dia ameno e seco tem hora boa para correr, e a noite para dormir de janela aberta", () => {
  const byId = new Map(rankActivities(makeForecast().hours).map((item) => [item.id, item]));
  assert.equal(byId.get("run")!.good, true);
  assert.equal(byId.get("sleep")!.good, true);
  assert.match(byId.get("run")!.when, /^Hoje, 5h às 22h/);
});

test("chuva o dia todo não recomenda nada ao ar livre", () => {
  const results = rankActivities(makeForecast(() => ({ rainChance: 95, code: 63 })).hours);
  assert.ok(results.every((item) => !item.good));
});

test("asfalto quente tira o cachorro da rua", () => {
  const dog = rankActivities(makeForecast((hour) => (hour.isDay ? { uv: 9 } : {})).hours).find((item) => item.id === "dog")!;
  assert.ok(Math.max(...dog.scores.slice(6, 19)) < 0.1);
  assert.equal(dog.good, true);
});

test("cidade inicial pelo fuso do aparelho", () => {
  assert.equal(defaultCity("America/Bahia").name, "Salvador");
  assert.equal(defaultCity("Asia/Tokyo").name, "São Paulo");
});

const event = (change: Partial<WorldEvent>): WorldEvent => ({
  id: "a",
  kind: "quake",
  title: "Terremoto",
  time: "2026-12-20T00:00:00Z",
  latitude: 0,
  longitude: 0,
  url: "https://example.com",
  magnitude: 5,
  ...change
});

test("o período esconde terremoto antigo, mas não ciclone ativo", () => {
  const now = at("2026-12-23T00:00:00Z");
  assert.equal(isInPeriod(event({}), 1, now), false);
  assert.equal(isInPeriod(event({}), 7, now), true);
  assert.equal(isInPeriod(event({ kind: "storm", ended: false }), 1, now), true);
  assert.equal(isInPeriod(event({ kind: "storm", ended: true }), 1, now), false);
});

test("ordem de importância", () => {
  const ids = sortEvents([
    event({ id: "fraco", magnitude: 4.2 }),
    event({ id: "ciclone", kind: "storm" }),
    event({ id: "forte", magnitude: 7.4 })
  ]).map((item) => item.id);
  assert.deepEqual(ids, ["forte", "ciclone", "fraco"]);
});

test("tempo decorrido", () => {
  const now = at("2026-12-23T12:00:00Z");
  assert.equal(ago("2026-12-23T11:59:30Z", now), "agora há pouco");
  assert.equal(ago("2026-12-23T11:20:00Z", now), "há 40 min");
  assert.equal(ago("2026-12-22T12:00:00Z", now), "há 24 h");
  assert.equal(ago("2026-12-20T12:00:00Z", now), "há 3 dias");
});

test("terremotos vizinhos contam através da linha de data", () => {
  const a = event({ id: "a", longitude: 179.5 });
  const b = event({ id: "b", longitude: -179.5 });
  const near = facts(a, [a, b], at("2026-12-23T00:00:00Z")).find(([label]) => label.startsWith("Outros"));
  assert.equal(near?.[1], "1 em 7 dias");
});
