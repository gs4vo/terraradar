import { Place } from "./sphere";

/** Vento a 10 m do chão em uma grade do mundo, em km/h. Linhas do norte para o sul; colunas de 0 para leste. */
export interface WindField {
  time: number;
  step: number;
  columns: number;
  rows: number;
  east: number[];
  north: number[];
}

/** Do vento calmo ao de temporal: até quantos km/h vale cada cor. */
export const WIND_COLORS: Array<[limit: number, color: string]> = [
  [12, "#8fb6e0"],
  [28, "#eaf5ff"],
  [50, "#ffe07a"],
  [80, "#ff9a3d"],
  [Infinity, "#ff5a4a"]
];

/** O vento em um ponto qualquer, misturando os quatro vizinhos da grade. */
export function windAt({ step, columns, rows, east, north }: WindField, { latitude, longitude }: Place): [east: number, north: number] {
  const x = ((((longitude % 360) + 360) % 360) / step) % columns;
  const y = Math.max(0, Math.min(rows - 1.001, (90 - latitude) / step));
  const [left, top] = [Math.floor(x), Math.floor(y)];
  const right = (left + 1) % columns;
  const [dx, dy] = [x - left, y - top];
  const mix = (grid: number[]) => {
    const above = grid[top * columns + left]! * (1 - dx) + grid[top * columns + right]! * dx;
    const below = grid[(top + 1) * columns + left]! * (1 - dx) + grid[(top + 1) * columns + right]! * dx;
    return above * (1 - dy) + below * dy;
  };
  return [mix(east), mix(north)];
}
