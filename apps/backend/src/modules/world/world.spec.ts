import assert from "node:assert/strict";
import test from "node:test";
import { CacheService } from "../../common/cache/cache.service";
import { EonetProvider, toLandEvent, toStorm } from "./eonet.provider";
import { GdacsProvider, toDisaster } from "./gdacs.provider";
import { toFrames } from "./satellite";
import { toAurora } from "./sky.service";
import { stationTrack, toGround } from "./station";
import { toTsunamis, TsunamiProvider } from "./tsunami.provider";
import { AlertsService } from "../alerts/alerts.service";
import { AlertWithArea } from "../alerts/alerts.types";
import { translatePlace } from "./translate";
import { toQuake, UsgsProvider } from "./usgs.provider";
import { WorldEvent } from "./world.types";
import { toAlertEvent, WorldService } from "./world.service";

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
    "western Indian-Antarctic Ridge": "Dorsal Índico-Antártica (oeste)",
    "off the coast of Aisen, Chile": "Perto da costa de Aisen, Chile",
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
  const service = new WorldService(
    usgs as unknown as UsgsProvider,
    eonet as unknown as EonetProvider,
    { getDisasters: async () => [] } as unknown as GdacsProvider,
    { getTsunamis: async () => [] } as unknown as TsunamiProvider,
    { all: () => ({ updatedAt: null, alerts: [] }) } as unknown as AlertsService,
    cache
  );

  await service.refresh();
  down = true;
  await service.refresh();
  const snapshot = await service.getSnapshot();
  assert.equal(snapshot.events.length, 1);
  assert.equal(snapshot.sources.quakes.ok, false);
  assert.ok(snapshot.sources.quakes.updatedAt);
  assert.equal(snapshot.sources.storms.updatedAt, null);
});

const bulletin = (title: string, category: string) => `<feed><title>${title}</title><entry>
  <title>ABOUT 16 MILES EAST OF GUGUAN</title><updated>2026-12-18T22:42:32Z</updated>
  <geo:lat>17.34</geo:lat><geo:long>146.1</geo:long>
  <summary><strong>Category:</strong> ${category}<br/><strong>Preliminary Magnitude: </strong>7.6(Mwp)
  <strong>Definition: </strong> or that a tsunami warning has been issued</summary></entry></feed>`;

test("só boletins que alertam viram tsunami no mapa", () => {
  const now = Date.parse("2026-12-19T00:00:00Z");
  const [alert] = toTsunamis(bulletin("TSUNAMI THREAT MESSAGE NUMBER 1", "Information"), now);
  assert.equal(alert?.title, "Alerta de tsunami");
  assert.equal(alert?.place, "26 km a leste de Guguan");
  assert.equal(alert?.magnitude, 7.6);
  assert.equal(toTsunamis(bulletin("Tsunami Bulletin", "Watch"), now)[0]?.level, 2);
  assert.equal(toTsunamis(bulletin("TSUNAMI INFORMATION STATEMENT NUMBER 1", "Information"), now).length, 0);
  assert.equal(toTsunamis(bulletin("FINAL TSUNAMI THREAT MESSAGE", "Information"), now).length, 0);
  assert.equal(toTsunamis(bulletin("Tsunami Bulletin", "Warning"), now + 2 * 86_400_000).length, 0);
});

test("enchentes entram sempre; secas, só as que preocupam", () => {
  const feature = (eventtype: string, alertlevel: string, country: string) => ({
    geometry: { coordinates: [-56, -26] },
    properties: { eventtype, alertlevel, country, eventid: 1, fromdate: "2026-12-01T00:00:00", todate: "2026-12-20T00:00:00" }
  });
  assert.equal(toDisaster(feature("FL", "Green", "Paraguay"))[0]?.place, "Paraguai");
  assert.equal(toDisaster(feature("DR", "Green", "Paraguay")).length, 0);
  const [drought] = toDisaster(feature("DR", "Orange", "Bolivia, , Colombia, Peru, Brazil, Panama"));
  assert.equal(drought?.place, "Brasil, Bolívia, Colômbia e mais 2 países");
  assert.equal(drought?.starts, "2026-12-01T00:00:00.000Z");
});

test("aviso do INMET vai para o mapa com a área e o meio dela", () => {
  const alert = {
    id: "7",
    starts: "2026-12-23T12:00:00-03:00",
    polygons: [[[[-50, -20], [-40, -20], [-40, -10], [-50, -20]]]]
  } as unknown as AlertWithArea;
  const event = toAlertEvent(alert);
  assert.deepEqual([event.longitude, event.latitude, event.time], [-45, -15, "2026-12-23T15:00:00.000Z"]);
  assert.equal(event.area?.[0]?.[0]?.length, 4);
});

test("aurora separa os dois polos", () => {
  const aurora = toAurora({ "Forecast Time": "2026-12-24T02:08:00Z", coordinates: [[0, 65, 40], [180, -70, 20], [0, 10, 9]] }, 2);
  assert.equal(aurora.north[25 * aurora.columns + 60], 40);
  assert.equal(aurora.south[30 * aurora.columns], 20);
  assert.equal(aurora.north.reduce((a, b) => a + b), 40);
});

test("posição da Estação Espacial confere com um rastreador independente", () => {
  // Rota da NASA para 24/12/2026 01:24 UTC; posição do wheretheiss.at no mesmo instante.
  const state = { time: Date.parse("2026-12-24T01:24:00Z"), position: [-1218.548, -6680.983, 51.704] as [number, number, number], velocity: [4.65432, -0.903897, -6.02492] as [number, number, number] };
  const { latitude, longitude, altitudeKm } = toGround(state);
  assert.ok(Math.abs(latitude - 0.494) < 0.2 && Math.abs(longitude - 146.342) < 0.2, `${latitude}, ${longitude}`);
  assert.equal(altitudeKm, 413);
  assert.equal(stationTrack([state], state.time + 3_600_000).length, 0);
});

test("fotos de satélite: uma por hora, pulando as que faltam", () => {
  const range = (from: string, to: string) => `2026-12-24T${from}:00Z/2026-12-24T${to}:00Z/PT10M`;
  const frames = toFrames(`<Domain>${range("02:50", "05:40")},${range("06:40", "09:50")}</Domain>`);
  const clock = frames.map(({ time }) => new Date(time).toISOString().slice(11, 16));
  assert.deepEqual(clock, ["04:50", "05:40", "06:50", "07:50", "08:50", "09:50"]);
  assert.match(frames.at(-1)!.tiles, /default\/2026-12-24T09:50:00Z\/GoogleMapsCompatible_Level7\/\{z\}\/\{y\}\/\{x\}\.png$/);
  assert.throws(() => toFrames("<Domain></Domain>"));
});
