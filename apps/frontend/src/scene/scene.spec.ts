import assert from "node:assert/strict";
import test from "node:test";
import { SUGGESTED } from "../lib/cities";
import { makeForecast } from "../lib/fixtures";
import { City } from "../lib/types";
import { nightSide } from "../world/night";
import { drawLandscape, LandscapeId, pickLandscape } from "./landscapes";
import { skyAt } from "./sky";

const town = (change: Partial<City>): City => ({ id: "x", name: "X", latitude: -10, longitude: -50, ...change });

test("o céu segue o sol", () => {
  const forecast = makeForecast();
  assert.equal(skyAt(forecast, 0).night, 1);
  const noon = skyAt(forecast, 12);
  assert.equal(noon.night, 0);
  assert.ok(noon.sun > 0.4 && noon.sun < 0.5);
  assert.notDeepEqual(noon.palette, skyAt(forecast, 0).palette);
});

test("perto do nascer do sol a distância é pequena dos dois lados", () => {
  const forecast = makeForecast();
  assert.ok(Math.abs(skyAt(forecast, 5.9).daylight + 0.1) < 1e-6);
  assert.ok(Math.abs(skyAt(forecast, 6.1).daylight - 0.1) < 1e-6);
});

test("verão e inverno polar seguem o que a previsão diz, sem nascer nem pôr do sol", () => {
  for (const isDay of [true, false]) {
    const forecast = makeForecast(() => ({ isDay }));
    forecast.days = forecast.days.map((day) => ({ ...day, sunrise: undefined, sunset: undefined }));
    assert.equal(skyAt(forecast, 12).night, isDay ? 0 : 1);
    assert.equal(skyAt(forecast, 1).night, isDay ? 0 : 1);
  }
});

test("chuva, neve e tempestade", () => {
  const with_ = (code: number) => skyAt(makeForecast(() => ({ code })), 12);
  assert.deepEqual([with_(63).rain, with_(63).snow, with_(63).storm], [true, false, false]);
  assert.deepEqual([with_(73).rain, with_(73).snow], [false, true]);
  assert.deepEqual([with_(95).rain, with_(95).storm], [true, true]);
});

test("cada capital sugerida tem o seu desenho", () => {
  const ids = SUGGESTED.map((city) => pickLandscape(city, { coastal: false, elevation: 0 }));
  assert.equal(new Set(ids).size, SUGGESTED.length);
});

test("as outras cidades ganham a paisagem do lugar", () => {
  const pick = (population: number, coastal: boolean, elevation: number) =>
    pickLandscape(town({ population }), { coastal, elevation });
  assert.equal(pick(1_000_000, true, 5), "metropole-praia");
  assert.equal(pick(20_000, true, 5), "praia");
  assert.equal(pick(1_000_000, false, 700), "metropole");
  assert.equal(pick(20_000, false, 1600), "serra");
  assert.equal(pick(20_000, false, 400), "interior");
  assert.equal(pickLandscape(town({ latitude: 69.6, population: 64_000 }), { coastal: true, elevation: 5 }), "porto");
});

test("os desenhos não têm número quebrado", () => {
  const ids: LandscapeId[] = ["sao-paulo", "rio", "brasilia", "salvador", "fortaleza", "belo-horizonte", "manaus", "curitiba", "recife", "porto-alegre", "florianopolis", "metropole", "metropole-praia", "praia", "metropole-porto", "porto", "serra", "interior"];
  for (const id of ids) assert.doesNotMatch(drawLandscape(id), /NaN|undefined|Infinity/, id);
});

test("à meia-noite em Greenwich o lado escuro está sobre a África, e não sobre o Pacífico", () => {
  // Solstício de dezembro: o polo norte fica no escuro.
  const ring = nightSide(Date.parse("2026-12-21T00:00:00Z")).geometry.coordinates[0]!;
  const edge = (longitude: number) => ring.slice(0, 181).find(([x]) => x === longitude)![1]!;
  assert.ok(ring.some(([, y]) => y === 90));
  assert.ok(edge(0) < -50);
  assert.ok(edge(180) > 50);
});
