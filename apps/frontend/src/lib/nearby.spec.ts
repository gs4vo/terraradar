import assert from "node:assert/strict";
import test from "node:test";
import { Camera } from "./cameras";
import { nearby } from "./nearby";

const camera = (id: string, latitude: number, longitude: number, live = false): Camera => ({
  id, latitude, longitude, live, title: id, place: "", player: "", credit: "", url: ""
});

test("mostra as câmeras mais próximas primeiro e ignora as distantes", () => {
  const found = nearby({ latitude: 0, longitude: 0 }, [camera("longe", 0, 5), camera("perto", 0, 0.5), camera("ao lado", 0, 0.1), camera("perto", 0, 0.5)]);
  assert.deepEqual(found.map(({ camera: { id } }) => id), ["ao lado", "perto"]);
  assert.equal(Math.round(found[0]!.km!), 11);
});

test("no aviso, vale estar dentro da área, com as de vídeo primeiro", () => {
  const square = (from: number, to: number): Array<[number, number]> => [[from, from], [to, from], [to, to], [from, to], [from, from]];
  const event = { latitude: 5, longitude: 5, area: [[square(0, 10), square(4, 6)]] };
  const found = nearby(event, [camera("foto", 1, 1), camera("vídeo", 9, 9, true), camera("no buraco", 5, 5), camera("fora", 11, 11)]);
  assert.deepEqual(found, [{ camera: camera("vídeo", 9, 9, true) }, { camera: camera("foto", 1, 1) }]);
});
