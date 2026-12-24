import assert from "node:assert/strict";
import test from "node:test";
import { toCities } from "./geocoding.provider";

test("prioriza o Brasil e cidades maiores, e ignora o que não é cidade", () => {
  const base = { latitude: 1, longitude: 1, feature_code: "PPL" };
  const cities = toCities([
    { ...base, id: 1, name: "Santos", country_code: "MX", population: 14 },
    { ...base, id: 2, name: "Santos", country_code: "BR", population: 418_608 },
    { ...base, id: 3, name: "Pico Santos", feature_code: "MT" },
    { ...base, id: 4, name: "Santos", country_code: "BR", population: 900 }
  ]);
  assert.deepEqual(cities.map((city) => city.id), ["2", "4", "1"]);
});
