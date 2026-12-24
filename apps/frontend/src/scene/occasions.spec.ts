import assert from "node:assert/strict";
import test from "node:test";
import { alertPeriod } from "../lib/alerts";
import { WeatherAlert } from "../lib/types";
import { occasionAt } from "./occasions";

test("luzes de Natal de dezembro ao Dia de Reis", () => {
  for (const day of ["2026-12-01", "2026-12-25", "2027-01-06"]) assert.equal(occasionAt(`${day}T12:00`, true).christmasLights, true);
  for (const day of ["2026-11-30", "2027-01-07"]) assert.equal(occasionAt(`${day}T12:00`, true).christmasLights, false);
});

test("Papai Noel só na noite da véspera", () => {
  assert.equal(occasionAt("2026-12-24T18:00", true).santa, false);
  assert.equal(occasionAt("2026-12-24T22:00", true).santa, true);
  assert.equal(occasionAt("2026-12-25T02:00", true).santa, true);
  assert.equal(occasionAt("2026-12-25T10:00", true).santa, false);
});

test("fogos crescem até a virada e acabam de madrugada", () => {
  const at = (time: string) => occasionAt(time, true).fireworks;
  assert.equal(at("2026-12-31T19:00"), 0);
  assert.ok(at("2026-12-31T23:00") > at("2026-12-31T20:00"));
  assert.equal(at("2027-01-01T00:00"), 1);
  assert.equal(at("2027-01-01T03:00"), 0);
});

test("festa junina só no Brasil", () => {
  assert.equal(occasionAt("2027-06-24T20:00", true).juneParty, true);
  assert.equal(occasionAt("2027-06-24T20:00", false).juneParty, false);
});

test("período do aviso no relógio da cidade", () => {
  const alert = { starts: "2026-12-24T00:00:00-03:00", ends: "2026-12-24T23:59:00-03:00" } as WeatherAlert;
  assert.equal(alertPeriod(alert, Date.parse("2026-12-24T12:00:00Z"), -10_800), "até hoje, 23h59");
  assert.equal(alertPeriod(alert, Date.parse("2026-12-23T22:00:00Z"), -10_800), "de amanhã, 0h até amanhã, 23h59");
  assert.equal(alertPeriod(alert, Date.parse("2026-12-24T12:00:00Z"), -14_400), "até hoje, 22h59");
});
