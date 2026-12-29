import assert from "node:assert/strict";
import test from "node:test";
import { BEACHES, seaUrl, toBeaches } from "./sea";

test("pede todas as praias de uma vez", () => {
  const params = new URL(seaUrl()).searchParams;
  assert.equal(params.get("latitude")!.split(",").length, BEACHES.length);
  assert.equal(params.get("longitude")!.split(",").length, BEACHES.length);
});

test("casa cada medida com a sua praia e pula as sem medida", () => {
  const response = BEACHES.map((_, index) => ({ current: { sea_surface_temperature: index === 0 ? null : 20 + index / 10, wave_height: index === 1 ? null : 1 } }));
  const beaches = toBeaches(response);
  assert.equal(beaches.length, BEACHES.length - 1);
  assert.equal(beaches[0]!.name, BEACHES[1]!.name);
  assert.equal(beaches[0]!.waveMeters, undefined);
  assert.equal(beaches[1]!.celsius, 20.2);
  assert.throws(() => toBeaches(response.slice(1)));
  assert.throws(() => toBeaches(BEACHES.map(() => ({}))));
});
