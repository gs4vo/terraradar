import { Place } from "../lib/sphere";

const RAD = Math.PI / 180;

/** Um ponto no espaço do mapa: sobre uma esfera de raio 1 no globo, ou de 0 a 1 no mapa plano. */
export type Spot = readonly [x: number, y: number, z: number];

export const onSphere = ({ longitude, latitude }: Place): Spot => {
  const across = Math.cos(latitude * RAD);
  return [across * Math.sin(longitude * RAD), Math.sin(latitude * RAD), across * Math.cos(longitude * RAD)];
};
export const onPlane = ({ longitude, latitude }: Place): Spot => [
  longitude / 360 + 0.5,
  0.5 - Math.asinh(Math.tan(Math.max(-85.05, Math.min(85.05, latitude)) * RAD)) / (2 * Math.PI),
  0
];

/** Inversa de uma matriz 4x4 em colunas, como as do WebGL. */
export function invert(matrix: ArrayLike<number>): Float64Array | undefined {
  const rows = Array.from({ length: 4 }, (_, row) => [
    ...Array.from({ length: 4 }, (_, column) => matrix[column * 4 + row]!),
    ...Array.from({ length: 4 }, (_, column) => Number(row === column))
  ]);
  for (let pivot = 0; pivot < 4; pivot++) {
    let best = pivot;
    for (let row = pivot + 1; row < 4; row++) if (Math.abs(rows[row]![pivot]!) > Math.abs(rows[best]![pivot]!)) best = row;
    [rows[pivot], rows[best]] = [rows[best]!, rows[pivot]!];
    const scale = rows[pivot]![pivot]!;
    if (!scale) return undefined;
    rows[pivot] = rows[pivot]!.map((value) => value / scale);
    for (let row = 0; row < 4; row++) {
      if (row === pivot) continue;
      const factor = rows[row]![pivot]!;
      rows[row] = rows[row]!.map((value, i) => value - factor * rows[pivot]![i]!);
    }
  }
  const result = new Float64Array(16);
  rows.forEach((row, r) => row.slice(4).forEach((value, column) => (result[column * 4 + r] = value)));
  return result;
}

/** Os três cantos de um triângulo que cobre a tela inteira. */
const CORNERS = [[-1, -1], [3, -1], [-1, 3]] as const;

/** A câmera do mapa em números: leva um lugar para a tela muito mais rápido que o MapLibre, que faz isso um a um. */
export class Projector {
  globe = true;
  width = 0;
  height = 0;
  eye: Spot = [0, 0, 1];
  /** Para onde olha cada canto do triângulo que cobre a tela. */
  rays: Spot[] = [];
  private matrix: ArrayLike<number> = new Float64Array(16);
  private middle = 0.5;

  /** Devolve se dá para desenhar com esta matriz. */
  update(matrix: ArrayLike<number>, globe: boolean, width: number, height: number, longitude: number): boolean {
    const back = invert(matrix);
    if (!back) return false;
    Object.assign(this, { matrix: Float64Array.from(matrix), globe, width, height, middle: longitude / 360 + 0.5 });
    const at = (x: number, y: number, z: number, w: number) =>
      [0, 1, 2, 3].map((row) => back[row]! * x + back[4 + row]! * y + back[8 + row]! * z + back[12 + row]! * w) as [number, number, number, number];
    const [ex, ey, ez, ew] = at(0, 0, 1, 0);
    this.eye = [ex / ew, ey / ew, ez / ew];
    this.rays = CORNERS.map(([x, y]) => {
      const [fx, fy, fz, fw] = at(x, y, 1, 1);
      return [fx - this.eye[0] * fw, fy - this.eye[1] * fw, fz - this.eye[2] * fw];
    });
    return true;
  }

  locate(place: Place): Spot {
    return this.globe ? onSphere(place) : onPlane(place);
  }

  /** Posição na tela e o quanto o ponto está de frente, de 0 (na borda, ou escondido) a 1. */
  project([x, y, z]: Spot): [x: number, y: number, facing: number] {
    const m = this.matrix;
    if (!this.globe) x += Math.round(this.middle - x);
    const w = m[3]! * x + m[7]! * y + m[11]! * z + m[15]!;
    if (w <= 0) return [-999, -999, 0];
    const left = ((m[0]! * x + m[4]! * y + m[8]! * z + m[12]!) / w / 2 + 0.5) * this.width;
    const top = (0.5 - (m[1]! * x + m[5]! * y + m[9]! * z + m[13]!) / w / 2) * this.height;
    if (!this.globe) return [left, top, 1];
    const [dx, dy, dz] = [this.eye[0] - x, this.eye[1] - y, this.eye[2] - z];
    return [left, top, Math.max(0, (x * dx + y * dy + z * dz) / Math.hypot(dx, dy, dz))];
  }
}
