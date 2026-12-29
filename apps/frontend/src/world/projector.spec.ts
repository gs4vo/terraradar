import assert from "node:assert/strict";
import test from "node:test";
import { invert, onPlane, onSphere, Projector } from "./projector";

/** Câmera a 3 raios do centro, olhando para o ponto 0, 0 do globo. */
function camera(): number[] {
  const [near, far, f] = [0.1, 10, 2];
  const [a, b] = [(far + near) / (near - far), (2 * far * near) / (near - far)];
  // Projeção vezes "afastar 3 em z", em colunas.
  return [f, 0, 0, 0, 0, f, 0, 0, 0, 0, a, -1, 0, 0, a * -3 + b, 3];
}

test("a inversa desfaz a matriz", () => {
  const matrix = camera();
  const back = invert(matrix)!;
  for (let row = 0; row < 4; row++) {
    for (let column = 0; column < 4; column++) {
      const value = [0, 1, 2, 3].reduce((sum, i) => sum + matrix[i * 4 + row]! * back[column * 4 + i]!, 0);
      assert.ok(Math.abs(value - Number(row === column)) < 1e-9);
    }
  }
  assert.equal(invert(new Array(16).fill(0)), undefined);
});

test("leva os lugares para a tela e esconde o outro lado do globo", () => {
  const projector = new Projector();
  assert.ok(projector.update(camera(), true, 400, 400, 0));
  assert.ok(Math.abs(projector.eye[2] - 3) < 1e-9);
  const [x, y, facing] = projector.project(onSphere({ longitude: 0, latitude: 0 }));
  assert.deepEqual([Math.round(x), Math.round(y)], [200, 200]);
  assert.ok(facing > 0.99);
  const [east, north] = [projector.project(onSphere({ longitude: 30, latitude: 0 })), projector.project(onSphere({ longitude: 0, latitude: 30 }))];
  assert.ok(east[0] > 210 && Math.abs(east[1] - 200) < 0.01);
  assert.ok(north[1] < 190 && Math.abs(north[0] - 200) < 0.01);
  assert.equal(projector.project(onSphere({ longitude: 180, latitude: 0 }))[2], 0);
});

test("no mapa plano, o lugar aparece na volta mais perto do meio", () => {
  assert.deepEqual(onPlane({ longitude: 0, latitude: 0 }).slice(0, 2), [0.5, 0.5]);
  assert.ok(onPlane({ longitude: 0, latitude: 60 })[1] < 0.5);
  const projector = new Projector();
  assert.ok(projector.update(camera(), false, 400, 400, 179));
  const near = projector.project(onPlane({ longitude: -179, latitude: 0 }));
  const same = projector.project([onPlane({ longitude: 181, latitude: 0 })[0], 0.5, 0]);
  assert.ok(Math.abs(near[0] - same[0]) < 1e-6);
});
