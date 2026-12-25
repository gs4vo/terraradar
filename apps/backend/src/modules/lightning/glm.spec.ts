import assert from "node:assert/strict";
import test from "node:test";
import { keyAt, keysIn, startOf, toFrame } from "./glm";

const KEY = "GLM-L2-LCFA/2026/359/02/OR_GLM-L2-LCFA_G19_s20263590243400_e20263590244000_c20263590244020.nc";

test("sabe a hora de um arquivo e pede só os seguintes", () => {
  const start = Date.parse("2026-12-25T02:43:40Z");
  assert.equal(startOf(KEY), start);
  assert.equal(startOf("outro.nc"), undefined);
  assert.ok(keyAt(start - 20_000) < KEY && keyAt(start + 1000) > KEY);
  assert.deepEqual(keysIn(`<Contents><Key>${KEY}</Key></Contents><Contents><Key>leia.txt</Key></Contents>`), [KEY]);
});

test("guarda só as detecções boas, com o segundo de cada uma", () => {
  const frame = toFrame(1000, {
    latitudes: [-23.551, 10, -30],
    longitudes: [-46.633, 20, -51.2],
    quality: [0, 1, 0],
    // 13107 é o zero da escala; -1 é 65535 lido com sinal, o fim dela.
    offsets: [13_107, 13_107, -1]
  });
  assert.deepEqual(frame, { at: 1000, flashes: [-4663, -2355, 0, -5120, -3000, 20] });
});
