import assert from "node:assert/strict";
import test from "node:test";
import { chooseStations } from "./radios";

let next = 0;
const station = (change: object = {}) => {
  next++;
  return {
    stationuuid: `${String(next).padStart(8, "0")}-aaaa-bbbb`,
    name: `Rádio ${next}`,
    url_resolved: `https://radio.example/${next}`,
    codec: "MP3",
    hls: 0,
    countrycode: "FR",
    state: "",
    geo_lat: 48.85,
    geo_long: 2.35 + next / 1000,
    clickcount: 1,
    ...change
  };
};

test("só ficam rádios que tocam no navegador e têm lugar", () => {
  const bad = [
    { url_resolved: "http://sem-cadeado.example" },
    { hls: 1 },
    { codec: "OGG" },
    { geo_lat: null },
    { geo_lat: 0, geo_long: 0 },
    { name: " " },
    { countrycode: "" }
  ];
  assert.deepEqual(chooseStations([...bad.map(station), null, "x"]), []);
  assert.equal(chooseStations([station({ name: " # Classic   Rock** " })])[0]!.name, "Classic Rock");
});

test("poucas por região, das mais ouvidas para as menos", () => {
  const chosen = chooseStations([1, 9, 5, 7, 3].map((clickcount) => station({ name: `Rádio ${clickcount}`, clickcount })));
  assert.deepEqual(chosen.map(({ name }) => name), ["Rádio 9", "Rádio 7", "Rádio 5"]);
});

test("muitas no mesmo ponto sem estado é um lugar inventado", () => {
  const center = { countrycode: "BR", geo_lat: -14.235, geo_long: -51.9253 };
  assert.deepEqual(chooseStations(Array.from({ length: 9 }, () => station(center))), []);
  const real = chooseStations([station({ ...center, state: "Goiás" })]);
  assert.equal(real[0]!.state, "Goiás");
});
