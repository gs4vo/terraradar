export type Point = [longitude: number, latitude: number];
export interface Place {
  latitude: number;
  longitude: number;
}

const RAD = Math.PI / 180;
export const EARTH_KM = 6371;

/** Distância em graus: 180 é o outro lado do mundo. */
export function degreesBetween(a: Place, b: Place): number {
  const h =
    Math.sin(((b.latitude - a.latitude) * RAD) / 2) ** 2 +
    Math.cos(a.latitude * RAD) * Math.cos(b.latitude * RAD) * Math.sin(((b.longitude - a.longitude) * RAD) / 2) ** 2;
  return (2 * Math.asin(Math.min(1, Math.sqrt(h)))) / RAD;
}

export function bearing(from: Place, to: Place): number {
  const turn = (to.longitude - from.longitude) * RAD;
  const [a, b] = [from.latitude * RAD, to.latitude * RAD];
  return Math.atan2(Math.sin(turn) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(turn)) / RAD;
}

/** Andando `degrees` em linha reta nesta direção, onde se chega. */
export function travel({ latitude, longitude }: Place, direction: number, degrees: number): Point {
  const [a, d, t] = [latitude * RAD, degrees * RAD, direction * RAD];
  const b = Math.asin(Math.sin(a) * Math.cos(d) + Math.cos(a) * Math.sin(d) * Math.cos(t));
  return [longitude + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(a), Math.cos(d) - Math.sin(a) * Math.sin(b)) / RAD, b / RAD];
}
