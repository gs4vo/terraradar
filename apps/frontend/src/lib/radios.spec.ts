import assert from "node:assert/strict";
import test from "node:test";
import { closest, dialFrom, localRadio, onePerCountry, placeOf, RadioStation, surpriseRadio } from "./radios";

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

test("o dial começa perto da pessoa e tem o mundo dos dois lados", () => {
  const { dial, first } = dialFrom(LIST.slice(0, 3).concat(station("lima", "PE", -12, -77), station("roma", "IT", 41.9, 12.5)), { latitude: -23.5, longitude: -46.6 });
  assert.equal(dial[first]!.id, "santos");
  assert.equal(new Set(dial.map(({ id }) => id)).size, dial.length);
  const many = Array.from({ length: 30 }, (_, i) => station(`r${i}`, i < 12 ? "BR" : `X${i}`, i < 12 ? -23 : 50, i));
  const wide = dialFrom(many, many[3]!, many[3]);
  assert.equal(wide.dial[wide.first]!.id, "r3");
  assert.ok(wide.first > 0 && wide.first < wide.dial.length - 10);
});
