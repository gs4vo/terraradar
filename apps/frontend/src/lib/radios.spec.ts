import assert from "node:assert/strict";
import test from "node:test";
import { closest, localRadio, onePerCountry, placeOf, RadioStation, surpriseRadio } from "./radios";

const station = (id: string, country: string, latitude: number, longitude: number, state?: string): RadioStation => ({
  id, country, latitude, longitude, state, name: id, stream: `https://radio.example/${id}`
});
const LIST = [station("paris", "FR", 48.8, 2.3), station("lyon", "FR", 45.7, 4.8), station("santos", "BR", -23.9, -46.3, "São Paulo"), station("tóquio", "JP", 35.7, 139.7)];

test("diz o lugar em português", () => {
  assert.equal(placeOf(LIST[2]!), "São Paulo, Brasil");
  assert.equal(placeOf(LIST[3]!), "Japão");
});

test("acha as rádios próximas", () => {
  assert.deepEqual(closest(LIST, LIST[0]!, 2).map(({ id }) => id), ["lyon", "santos"]);
  assert.equal(localRadio(LIST, { latitude: -23.55, longitude: -46.63 })?.id, "santos");
  assert.equal(localRadio(LIST, { latitude: 0, longitude: 0 }), undefined);
  assert.deepEqual(onePerCountry(LIST).map(({ id }) => id), ["paris", "santos", "tóquio"]);
});

test("a surpresa sorteia o país e não repete a atual", () => {
  assert.equal(surpriseRadio(LIST, undefined, () => 0.99)?.id, "tóquio");
  assert.equal(surpriseRadio(LIST, "tóquio", () => 0.99)?.id, "santos");
  assert.equal(surpriseRadio([], undefined), undefined);
});
