import assert from "node:assert/strict";
import test from "node:test";
import { makeForecast } from "../lib/fixtures";
import { nightSide } from "../world/night";
import { drawLandscape, LandscapeId } from "./landscapes";
import { NEW_ME, validMe } from "./me";
import { randomScenery, SCENERY } from "./scenery";
import { skyAt } from "./sky";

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

test("o cenário é sorteado entre todos e nunca repete o último", () => {
  const all = Object.keys(SCENERY) as LandscapeId[];
  const drawn = Array.from({ length: 200 }, (_, i) => randomScenery("rio", i / 200));
  assert.ok(!drawn.includes("rio"));
  assert.equal(new Set(drawn).size, all.length - 1);
  assert.ok(all.includes(randomScenery(undefined, 1)));
});

test("um personagem guardado só vale se todas as peças ainda existem", () => {
  assert.deepEqual(validMe({ ...NEW_ME, pet: "cat" }), { ...NEW_ME, pet: "cat" });
  assert.equal(validMe({ ...NEW_ME, shirt: "url(x)" }), undefined);
  assert.equal(validMe({ ...NEW_ME, pet: "dragon" }), undefined);
  assert.equal(validMe(null), undefined);
});

test("os desenhos não têm número quebrado", () => {
  for (const id of Object.keys(SCENERY) as LandscapeId[]) assert.doesNotMatch(drawLandscape(id), /NaN|undefined|Infinity/, id);
});

test("à meia-noite em Greenwich o lado escuro está sobre a África, e não sobre o Pacífico", () => {
  // Solstício de dezembro: o polo norte fica no escuro.
  const ring = nightSide(Date.parse("2026-12-21T00:00:00Z")).geometry.coordinates[0]!;
  const edge = (longitude: number) => ring.slice(0, 181).find(([x]) => x === longitude)![1]!;
  assert.ok(ring.some(([, y]) => y === 90));
  assert.ok(edge(0) < -50);
  assert.ok(edge(180) > 50);
});
