import { StationPoint } from "./types";

const RAD = Math.PI / 180;
type Vector = [number, number, number];

const toVector = ({ longitude, latitude }: StationPoint): Vector => [
  Math.cos(latitude * RAD) * Math.cos(longitude * RAD),
  Math.cos(latitude * RAD) * Math.sin(longitude * RAD),
  Math.sin(latitude * RAD)
];

/** Onde a estação está em um instante. O servidor manda um ponto a cada 4 minutos; entre eles, segue a curva da Terra. */
export function stationAt(points: StationPoint[], time: number): StationPoint | undefined {
  const next = points.findIndex((point) => point.time > time);
  if (next < 1) return undefined;
  const from = points[next - 1]!;
  const to = points[next]!;
  const along = (time - from.time) / (to.time - from.time);
  const a = toVector(from);
  const b = toVector(to);
  const angle = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const [p, q] = angle < 1e-6 ? [1 - along, along] : [Math.sin((1 - along) * angle), Math.sin(along * angle)];
  const [x, y, z] = a.map((value, axis) => value * p + b[axis]! * q) as Vector;
  const blend = (key: "altitudeKm" | "speedKmh") => from[key] + (to[key] - from[key]) * along;
  return {
    time,
    longitude: Math.atan2(y, x) / RAD,
    latitude: Math.atan2(z, Math.hypot(x, y)) / RAD,
    altitudeKm: blend("altitudeKm"),
    speedKmh: blend("speedKmh")
  };
}

const LAP = 93 * 60_000;
const STEP = 60_000;

/** A próxima volta ao redor da Terra, sem saltar ao cruzar a linha internacional de data. */
export function nextLap(points: StationPoint[], now: number): Array<[number, number]> {
  const path: Array<[number, number]> = [];
  for (let time = now; time <= now + LAP; time += STEP) {
    const point = stationAt(points, time);
    if (!point) break;
    let { longitude } = point;
    const previous = path.at(-1)?.[0] ?? longitude;
    while (longitude - previous > 180) longitude -= 360;
    while (longitude - previous < -180) longitude += 360;
    path.push([longitude, point.latitude]);
  }
  return path;
}
