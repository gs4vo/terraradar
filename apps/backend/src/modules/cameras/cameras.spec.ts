import assert from "node:assert/strict";
import test from "node:test";
import { clustersUrl, parseTiles, toCameras } from "./windy";

test("lê os blocos do mapa e recusa o que não presta", () => {
  assert.deepEqual(parseTiles("4/5/8,4/6/8,4/5/8"), [{ z: 4, x: 5, y: 8 }, { z: 4, x: 6, y: 8 }]);
  for (const bad of ["", "3/1/1", "4/16/1", "4/5", "a/b/c", "4/5/8,", "17/1/1"]) assert.equal(parseTiles(bad), null, bad);
  assert.equal(parseTiles(Array.from({ length: 17 }, (_, x) => `5/${x}/8`).join(",")), null);
});

test("o bloco cabe no limite da Windy", () => {
  const params = new URL(clustersUrl({ z: 4, x: 5, y: 8 })).searchParams;
  assert.equal(params.get("westLon"), "-67.5");
  assert.equal(params.get("eastLon"), "-45");
  assert.equal(params.get("northLat"), "0");
  assert.ok(Number(params.get("northLat")) - Number(params.get("southLat")) <= 22.5);
});

test("só aceita câmeras ativas com player da própria Windy", () => {
  const camera = (change: object) => ({
    webcamId: 1179853135,
    title: "Sydney: Harbour Bridge",
    status: "active",
    lastUpdatedOn: "2026-12-24T12:00:00.000Z",
    location: { latitude: -33.8, longitude: 151.2, city: "Sydney", region: "Nova Gales do Sul", country: "Austrália", country_code: "AU" },
    player: { day: "https://webcams.windy.com/webcams/public/embed/player/1179853135/day" },
    urls: { detail: "https://webcams.windy.com/webcams/1179853135" },
    ...change
  });
  const [first, ...rest] = toCameras([
    camera({}),
    camera({ status: "inactive" }),
    camera({ player: { day: "https://malvado.example/windy.com/" } }),
    camera({ player: { day: "https://windy.com.malvado.example/" } }),
    camera({ location: {} }),
    null
  ]);
  assert.equal(rest.length, 0);
  assert.equal(first!.id, "windy-1179853135");
  assert.equal(first!.place, "Sydney, Nova Gales do Sul, Austrália");
  assert.equal(first!.live, false);
  assert.deepEqual(toCameras({ error: "Forbidden" }), []);
});
