import { interpolate, StateVector, toDate, Vector } from "./station";
import { StationPass } from "./world.types";

const RAD = Math.PI / 180;
const EARTH_RADIUS = 6378.137;
const FLATTENING = 1 / 298.257;
const STEP_MS = 10_000;
const DAYS_AHEAD = 5;
const MAX_PASSES = 4;
/** Abaixo disto há prédios e árvores na frente. */
const MIN_ELEVATION = 10;
const GOOD_ELEVATION = 25;
/** Com o sol 6 graus abaixo do horizonte o céu já está escuro o bastante. */
const DARK = -6;
const DIRECTIONS = ["norte", "nordeste", "leste", "sudeste", "sul", "sudoeste", "oeste", "noroeste"];

const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const minus = (a: Vector, b: Vector): Vector => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Direção do sol, no referencial do equador da data. */
export function sunDirection(time: number): Vector {
  const days = daysSince2000(time);
  const anomaly = (357.529 + 0.98560028 * days) * RAD;
  const longitude = (280.459 + 0.98564736 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD;
  const tilt = 23.439 * RAD;
  return [Math.cos(longitude), Math.cos(tilt) * Math.sin(longitude), Math.sin(tilt) * Math.sin(longitude)];
}

const daysSince2000 = (time: number) => time / 86_400_000 + 2440587.5 - 2451545;

/** A estação brilha porque reflete o sol: some quando entra na sombra da Terra. */
export function isLit(station: Vector, sun: Vector): boolean {
  const along = dot(station, sun);
  return along > 0 || Math.sqrt(dot(station, station) - along * along) > EARTH_RADIUS;
}

interface Sight {
  elevation: number;
  azimuth: number;
  sunElevation: number;
}

export function sight(station: Vector, sun: Vector, latitude: number, longitude: number, time: number): Sight {
  const phi = latitude * RAD;
  const theta = (280.46061837 + 360.98564736629 * daysSince2000(time) + longitude) * RAD;
  const up: Vector = [Math.cos(phi) * Math.cos(theta), Math.cos(phi) * Math.sin(theta), Math.sin(phi)];
  const east: Vector = [-Math.sin(theta), Math.cos(theta), 0];
  const north: Vector = [-Math.sin(phi) * Math.cos(theta), -Math.sin(phi) * Math.sin(theta), Math.cos(phi)];
  const squash = (1 - FLATTENING) ** 2;
  const n = EARTH_RADIUS / Math.sqrt(1 - (1 - squash) * Math.sin(phi) ** 2);
  const place: Vector = [n * up[0], n * up[1], n * squash * up[2]];
  const view = minus(station, place);
  return {
    elevation: Math.asin(dot(view, up) / Math.sqrt(dot(view, view))) / RAD,
    azimuth: (Math.atan2(dot(view, east), dot(view, north)) / RAD + 360) % 360,
    sunElevation: Math.asin(dot(sun, up)) / RAD
  };
}

const direction = (azimuth: number) => DIRECTIONS[Math.round(azimuth / 45) % 8]!;

/** Próximas vezes em que a estação passa alta no céu, iluminada, com o lugar já no escuro. */
export function visiblePasses(orbit: StateVector[], latitude: number, longitude: number, now: number): StationPass[] {
  const passes: StationPass[] = [];
  let current: Array<Sight & { time: number }> = [];
  const finish = () => {
    if (current.length > 0) {
      const top = current.reduce((best, item) => (item.elevation > best.elevation ? item : best));
      const [first, last] = [current[0]!, current.at(-1)!];
      if (top.elevation >= GOOD_ELEVATION) {
        passes.push({
          starts: new Date(first.time).toISOString(),
          ends: new Date(last.time).toISOString(),
          height: Math.round(top.elevation),
          from: direction(first.azimuth),
          to: direction(last.azimuth)
        });
      }
    }
    current = [];
  };

  const until = Math.min(now + DAYS_AHEAD * 86_400_000, orbit.at(-1)?.time ?? 0);
  let index = 0;
  for (let time = Math.max(now, orbit[0]?.time ?? Infinity); time < until && passes.length < MAX_PASSES; time += STEP_MS) {
    while (orbit[index + 1]!.time <= time) index += 1;
    const position = toDate(interpolate(orbit[index]!, orbit[index + 1]!, time), time);
    const sun = sunDirection(time);
    const seen = sight(position, sun, latitude, longitude, time);
    if (seen.elevation >= MIN_ELEVATION && seen.sunElevation <= DARK && isLit(position, sun)) {
      current.push({ ...seen, time });
    } else {
      finish();
      // Longe do horizonte, a estação leva vários minutos para aparecer.
      if (seen.elevation < -25) time += 4 * 60_000;
    }
  }
  finish();
  return passes;
}
