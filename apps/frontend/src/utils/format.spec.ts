import assert from "node:assert/strict";
import test from "node:test";
import { formatCoordinates, formatTemperature } from "./format";

test("formatCoordinates formats with four decimals", () => {
  assert.equal(formatCoordinates(-24.725, -53.7417), "-24.7250, -53.7417");
});

test("formatTemperature formats Celsius temperatures when available", () => {
  assert.equal(formatTemperature(24.4), "24°C");
  assert.equal(formatTemperature(undefined), "Indisponível");
});
