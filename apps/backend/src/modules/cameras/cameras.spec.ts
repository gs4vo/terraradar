import assert from "node:assert/strict";
import test from "node:test";
import { clustersUrl, nearUrls, parseTiles, sunIsLow, toCameras, topUrls } from "./windy";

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
    images: { current: { preview: "https://imgproxy.windy.com/_/preview/plain/current/1179853135/original.jpg" } },
    ...change
  });
  const [strange] = toCameras([camera({ images: { current: { preview: "https://malvado.example/foto.jpg" } } })]);
  assert.equal(strange!.photo, undefined);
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
  assert.match(first!.photo!, /^https:\/\/imgproxy\.windy\.com\//);
  assert.deepEqual(toCameras({ error: "Forbidden" }), []);
});

test("as mais vistas de cada filtro, em páginas de 50", () => {
  const brazil = topUrls("BR")!.map((url) => new URL(url).searchParams);
  assert.deepEqual(brazil.map((params) => params.get("offset")), ["0", "50", "100", "150", "200"]);
  assert.ok(brazil.every((params) => params.get("countries") === "BR" && params.get("limit") === "50"));
  assert.equal(topUrls("all")!.length, 7);
  for (const bad of ["", "volcano", "constructor"]) assert.equal(topUrls(bad), null, bad);
});

test("lê a lista em páginas e o assunto da câmera", () => {
  const webcam = (id: number, ...categories: string[]) => ({
    webcamId: id,
    title: "Câmera",
    status: "active",
    location: { latitude: 1, longitude: 1 },
    player: { day: "https://webcams.windy.com/x" },
    categories: categories.map((name) => ({ id: name }))
  });
  const cameras = toCameras({ total: 4, webcams: [webcam(1, "coast", "beach"), webcam(2, "landscape", "city"), webcam(3, "mountain"), webcam(4, "traffic")] });
  assert.deepEqual(cameras.map(({ kind }) => kind), ["beach", "city", "nature", undefined]);
});

test("sabe onde o sol está perto do horizonte", () => {
  // Em São Paulo, no fim de dezembro, o sol se põe perto de 18h55 (21h55 UTC).
  const saoPaulo = { latitude: -23.55, longitude: -46.63 };
  assert.equal(sunIsLow(saoPaulo, Date.parse("2026-12-24T21:55:00Z")), true);
  assert.equal(sunIsLow(saoPaulo, Date.parse("2026-12-24T15:00:00Z")), false);
  assert.equal(sunIsLow(saoPaulo, Date.parse("2026-12-25T03:00:00Z")), false);
  assert.ok(topUrls("sun")!.length > topUrls("all")!.length);
});

test("procura em volta de um ponto, com o lugar arredondado", () => {
  const near = nearUrls(-23.5505, -46.6333).map((url) => new URL(url).searchParams.get("nearby"));
  assert.deepEqual(near, ["-23.6,-46.6,20", "-23.6,-46.6,100"]);
});
