import assert from "node:assert/strict";
import test from "node:test";
import { toPast } from "./eonet.provider";
import { ErddapTable, toWind, windUrl } from "./wind";

const table = (change: (latitude: number, longitude: number) => [number | null, number | null]): ErddapTable => {
  const rows: Array<Array<string | number | null>> = [];
  for (let latitude = -90; latitude <= 90; latitude += 2)
    for (let longitude = 0; longitude < 360; longitude += 2) rows.push(["2026-12-25T15:00:00Z", latitude, longitude, ...change(latitude, longitude)]);
  return { table: { columnNames: ["time", "latitude", "longitude", "ugrd10m", "vgrd10m"], rows } };
};

test("o vento vira uma grade do norte para o sul em km/h", () => {
  const wind = toWind(table((latitude, longitude) => [latitude === 88 && longitude === 4 ? 10 : 0, -5]));
  assert.equal(wind.east.length, 91 * 180);
  assert.equal(wind.east[180 + 2], 36);
  assert.equal(wind.east[2], 0);
  assert.equal(wind.north[0], -18);
  assert.equal(wind.time, Date.UTC(2026, 11, 25, 15));
});

test("vento incompleto é recusado", () => {
  assert.throws(() => toWind(table((latitude) => (latitude > 0 ? [1, 1] : [null, null]))));
  assert.throws(() => toWind({}));
  assert.match(decodeURIComponent(windUrl(Date.UTC(2026, 11, 25, 15, 40))), /ugrd10m\[\(2026-12-25T15:00:00Z\)\]\[\(-90\):4:\(90\)\]/);
});

test("um ciclone encerrado guarda a hora de cada ponto", () => {
  const point = (date: string, coordinates: number[]) => ({ date, type: "Point", coordinates });
  const [storm] = toPast({
    id: "s",
    title: "Tropical Cyclone Yani",
    closed: "2026-12-21T00:00:00Z",
    categories: [{ id: "severeStorms" }],
    geometry: [point("2026-12-12T00:00:00Z", [61, -12]), point("2026-12-11T18:00:00Z", [60, -11])]
  });
  assert.deepEqual(storm?.track, [[60, -11], [61, -12]]);
  assert.deepEqual(storm?.times, [Date.UTC(2026, 11, 11, 18), Date.UTC(2026, 11, 12)]);
});
