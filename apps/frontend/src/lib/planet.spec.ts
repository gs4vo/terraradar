import assert from "node:assert/strict";
import test from "node:test";
import { CITIES, countdown, midnightIn, newYearNear, turnsOf } from "./newYear";
import { blastText, farText, groundText, moonText, sizeText } from "./planet";

const iso = (at: number) => new Date(at).toISOString().slice(0, 16);

test("a virada chega na hora certa em cada fuso", () => {
  assert.equal(iso(midnightIn("Pacific/Kiritimati", 2027)), "2026-12-31T10:00");
  assert.equal(iso(midnightIn("Pacific/Auckland", 2027)), "2026-12-31T11:00");
  assert.equal(iso(midnightIn("Asia/Kathmandu", 2027)), "2026-12-31T18:15");
  assert.equal(iso(midnightIn("America/Sao_Paulo", 2027)), "2027-01-01T03:00");
  assert.equal(iso(midnightIn("Pacific/Pago_Pago", 2027)), "2027-01-01T11:00");
});

test("as viradas vêm em ordem e nenhuma cidade fica de fora", () => {
  const turns = turnsOf(2027);
  assert.equal(turns.flatMap(({ cities }) => cities).length, CITIES.length);
  assert.ok(turns.every((turn, i) => i === 0 || turn.at > turns[i - 1]!.at));
  assert.equal(turns[0]!.cities[0]!.name, "Kiritimati");
  assert.ok(turns.length >= 30);
});

test("a virada só aparece nos últimos dias do ano, até o mundo inteiro virar", () => {
  assert.equal(newYearNear(Date.parse("2026-12-27T12:00Z")), undefined);
  assert.equal(newYearNear(Date.parse("2026-12-29T12:00Z")), 2027);
  assert.equal(newYearNear(Date.parse("2027-01-01T11:30Z")), 2027);
  assert.equal(newYearNear(Date.parse("2027-01-03T00:00Z")), undefined);
});

test("contagem regressiva", () => {
  assert.equal(countdown(3_661_000), "01:01:01");
  assert.equal(countdown(86_400_000 + 5000), "1 dia e 00:00:05");
  assert.equal(countdown(-5), "00:00:00");
});

test("números do espaço e do chão em palavras", () => {
  assert.equal(farText(543_200), "543 mil km");
  assert.equal(farText(2_940_000), "2,9 milhões de km");
  assert.equal(moonText(200_000), "mais perto que a Lua");
  assert.equal(moonText(768_800), "2 vezes a distância da Lua");
  assert.match(sizeText({ from: 10, to: 22 }), /ônibus/);
  assert.match(blastText(30), /2 bombas/);
  assert.match(groundText(1), /calmo/);
});
