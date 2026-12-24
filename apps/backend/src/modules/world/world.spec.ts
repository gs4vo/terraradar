import assert from "node:assert/strict";
import test from "node:test";
import { CacheService } from "../../common/cache/cache.service";
import { EonetProvider, toLandEvent, toStorm } from "./eonet.provider";
import { translatePlace } from "./translate";
import { toQuake, UsgsProvider } from "./usgs.provider";
import { WorldEvent } from "./world.types";
import { WorldService } from "./world.service";

test("traduz os lugares do USGS", () => {
  const cases: Record<string, string> = {
    "27 km NNW of Port-Olry, Vanuatu": "27 km a norte-noroeste de Port-Olry, Vanuatu",
    "34 km ESE of Erciş, Turkey": "34 km a leste-sudeste de Erciş, Turquia",
    "56 km WNW of Lebu, Chile": "56 km a oeste-noroeste de Lebu, Chile",
    "East of Hokkaido, Japan": "A leste de Hokkaido, Japão",
    "south of the Fiji Islands": "Ao sul das Ilhas Fiji",
    "southeast of Easter Island": "A sudeste da Ilha de Páscoa",
    "south of Africa": "Ao sul da África",
    "South Sandwich Islands region": "Ilhas Sandwich do Sul",
    "central Mid-Atlantic Ridge": "Dorsal Mesoatlântica (central)",
    "Kermadec Islands, New Zealand": "Ilhas Kermadec, Nova Zelândia",
    "Bonin Islands, Japan region": "Ilhas Bonin, Japão",
    "54 km W of Atka, Alaska": "54 km a oeste de Atka, Alasca",
    "Lugar Desconhecido": "Lugar Desconhecido"
  };
  for (const [from, to] of Object.entries(cases)) {
    assert.equal(translatePlace(from), to);
  }
});

const point = (date: string, coordinates: number[], magnitudeValue?: number, magnitudeUnit?: string) => ({
  date,
  type: "Point",
  coordinates,
  magnitudeValue,
  magnitudeUnit
});

test("queimadas controladas não aparecem como incêndio", () => {
  const event = (title: string) => ({
    id: "x",
    title,
    categories: [{ id: "wildfires" }],
    geometry: [point("2026-12-11T07:03:00Z", [-114, 32], 908, "acres")]
  });
  assert.equal(toLandEvent(event("Prescribed Fire Rx Newton 0510, Newton, Texas")).length, 0);
  assert.equal(toLandEvent(event("NP RX - KINGS LAKE, Pend Oreille, Washington")).length, 0);
  const [fire] = toLandEvent(event("Wildfire Marsh 2, Yuma, Arizona"));
  assert.equal(fire?.title, "Incêndio Marsh 2");
  assert.equal(fire?.hectares, 367);
});

test("ciclone usa a medição mais recente, converte nós e não quebra na linha de data", () => {
  const event = {
    id: "s",
    title: "Tropical Cyclone 08P",
    closed: null,
    geometry: [point("2026-12-23T18:00:00Z", [-179, -13], 65, "kts"), point("2026-12-23T06:00:00Z", [179, -12], 80, "kts")]
  };
  const [storm] = toStorm(event);
  assert.equal(storm?.title, "Ciclone tropical 08P");
  assert.equal(storm?.windKmh, 120);
  assert.equal(storm?.peakWindKmh, 148);
  assert.deepEqual(storm?.track, [[179, -12], [181, -13]]);
  assert.equal(toStorm({ ...event, closed: "2026-12-24" }, Date.parse("2027-01-20")).length, 0);
});

test("terremoto sem magnitude ou que não é terremoto é descartado", () => {
  const geometry = { coordinates: [10, 20, -0.4] };
  assert.equal(toQuake({ id: "a", geometry, properties: { mag: null, time: 1 } }).length, 0);
  assert.equal(toQuake({ id: "a", geometry, properties: { mag: 5, time: 1, type: "explosion" } }).length, 0);
  const [quake] = toQuake({ id: "a", geometry, properties: { mag: 5, time: 1, type: "earthquake" } });
  assert.equal(quake?.title, "Terremoto de magnitude 5,0");
  assert.equal(quake?.depthKm, 0);
});

test("se uma fonte cai, os últimos dados dela continuam", async () => {
  const quake = toQuake({ id: "a", geometry: { coordinates: [1, 2, 3] }, properties: { mag: 5, time: 1 } });
  let down = false;
  const usgs = { getQuakes: async (): Promise<WorldEvent[]> => (down ? Promise.reject(new Error("fora")) : quake) };
  const eonet = { getStorms: () => Promise.reject(new Error("fora")), getLandEvents: async () => [] };
  const cache = new CacheService({ get: () => undefined } as never);
  const service = new WorldService(usgs as unknown as UsgsProvider, eonet as unknown as EonetProvider, cache);

  await service.refresh();
  down = true;
  await service.refresh();
  const snapshot = await service.getSnapshot();
  assert.equal(snapshot.events.length, 1);
  assert.equal(snapshot.sources.quakes.ok, false);
  assert.ok(snapshot.sources.quakes.updatedAt);
  assert.equal(snapshot.sources.storms.updatedAt, null);
});
