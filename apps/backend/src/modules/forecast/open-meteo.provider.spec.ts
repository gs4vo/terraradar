import assert from "node:assert/strict";
import test from "node:test";
import { OpenMeteoResponse, sunTimes, toForecast } from "./open-meteo.provider";

const hours = Array.from({ length: 48 }, (_, i) => `2026-12-${23 + Math.floor(i / 24)}T${String(i % 24).padStart(2, "0")}:00`);
const response: OpenMeteoResponse = {
  timezone: "America/Sao_Paulo",
  utc_offset_seconds: -10_800,
  elevation: 760.4,
  current: { time: "2026-12-23T20:45", temperature_2m: 28.2, is_day: 0, weather_code: 3 },
  hourly: { time: hours, temperature_2m: hours.map((_, i) => i), is_day: hours.map(() => 1) },
  daily: { time: ["2026-12-23", "2026-12-24"], sunrise: ["2026-12-23T05:17", "1970-01-01T00:00"], sunset: ["2026-12-23T18:53", ""] }
};

test("as horas começam na hora atual do lugar", () => {
  const forecast = toForecast(response, false);
  assert.equal(forecast.hours[0]?.time, "2026-12-23T20:00");
  assert.equal(forecast.hours[0]?.temperature, 20);
  assert.equal(forecast.hours.at(-1)?.time, "2026-12-24T23:00");
  assert.equal(forecast.now.isDay, false);
  assert.equal(forecast.elevation, 760);
});

test("nascer do sol inexistente (região polar) fica ausente", () => {
  const [first, second] = toForecast(response, false).days;
  assert.equal(first?.sunrise, "05:17");
  assert.equal(second?.sunrise, undefined);
  assert.equal(second?.sunset, undefined);
});

test("sol da meia-noite e noite polar não viram horários falsos", () => {
  assert.deepEqual(sunTimes("00:00", "00:00"), {});
  assert.deepEqual(sunTimes("02:55", "00:03"), { sunrise: "02:55", sunset: "00:03" });
});

test("resposta incompleta vira erro, não zeros", () => {
  assert.throws(() => toForecast({}, false));
});
