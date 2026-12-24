import { dayLabel } from "./forecast";
import { Forecast, StationPass, StationPoint } from "./types";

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

/** "Passa hoje às 19h12, por 4 min. Aparece no sudoeste…", no relógio da cidade. */
export function passSentence(pass: StationPass, forecast: Pick<Forecast, "utcOffsetSeconds" | "hours">, now: number): string {
  const local = (time: number) => new Date(time + forecast.utcOffsetSeconds * 1000).toISOString();
  const starts = local(Date.parse(pass.starts));
  const minutes = Math.max(1, Math.round((Date.parse(pass.ends) - Date.parse(pass.starts)) / 60_000));
  const day = dayLabel(starts, local(now)).toLowerCase();
  const height = pass.height >= 65 ? "passa quase em cima de você" : pass.height >= 40 ? "chega à metade da altura do céu" : "passa baixa";
  const clouds = forecast.hours.find((hour) => hour.time.slice(0, 13) === starts.slice(0, 13))?.cloudCover ?? 0;
  const sentence = `Passa ${day} às ${Number(starts.slice(11, 13))}h${starts.slice(14, 16)}, por ${minutes} min, como uma estrela brilhante e rápida. Aparece no ${pass.from} e ${height}.`;
  return clouds >= 70 ? `${sentence} Mas o céu deve estar nublado.` : sentence;
}
