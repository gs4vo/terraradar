import { clamp } from "../lib/math";
import { Aurora } from "../lib/types";
import { sunAt } from "./night";

const RAD = Math.PI / 180;
const SIZE = 512;
const FIRST_LATITUDE = 40;
/** O mapa plano termina aqui. */
export const MAX_LATITUDE = 85.0511;

/** Sem escuridão não se vê aurora: 0 com o sol no horizonte, 1 com ele 12 graus abaixo. */
export function darkness(longitude: number, latitude: number, sun: ReturnType<typeof sunAt>): number {
  const height = Math.asin(
    Math.sin(latitude * RAD) * Math.sin(sun.declination) +
      Math.cos(latitude * RAD) * Math.cos(sun.declination) * Math.cos(longitude * RAD - sun.noon)
  );
  return clamp(-height / RAD / 12);
}

/** Chance em um ponto, suavizada entre os quadrados da grade. */
export function chanceAt(aurora: Aurora, longitude: number, latitude: number): number {
  const grid = latitude > 0 ? aurora.north : aurora.south;
  const rows = grid.length / aurora.columns;
  const row = Math.abs(latitude) - FIRST_LATITUDE;
  if (row < 0) return 0;
  const column = ((longitude + 180) / 360) * aurora.columns - 0.5;
  const at = (r: number, c: number) =>
    grid[Math.min(r, rows - 1) * aurora.columns + ((c + aurora.columns) % aurora.columns)] ?? 0;
  const r = Math.floor(row);
  const c = Math.floor(column);
  const [fr, fc] = [row - r, column - c];
  return (at(r, c) * (1 - fc) + at(r, c + 1) * fc) * (1 - fr) + (at(r + 1, c) * (1 - fc) + at(r + 1, c + 1) * fc) * fr;
}

/** Desenha o brilho em uma imagem do mundo inteiro, na mesma deformação do mapa. */
export function auroraImage(aurora: Aurora, now: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext("2d")!;
  const image = g.createImageData(SIZE, SIZE);
  const sun = sunAt(now);
  for (let y = 0; y < SIZE; y += 1) {
    const latitude = Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 0.5)) / SIZE))) / RAD;
    if (Math.abs(latitude) < FIRST_LATITUDE) continue;
    for (let x = 0; x < SIZE; x += 1) {
      const longitude = ((x + 0.5) / SIZE) * 360 - 180;
      const strength = clamp((chanceAt(aurora, longitude, latitude) - 4) / 40) * darkness(longitude, latitude, sun);
      const violet = clamp((strength - 0.55) / 0.45);
      image.data.set([40 + 130 * violet, 255 - 90 * violet, 150 + 90 * violet, 235 * strength ** 0.7], (y * SIZE + x) * 4);
    }
  }
  g.putImageData(image, 0, 0);
  return canvas.toDataURL();
}
