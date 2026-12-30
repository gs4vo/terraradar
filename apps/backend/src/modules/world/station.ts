import { StationPoint } from "./world.types";

/** Posição (km) e velocidade (km/s) em um referencial que não gira com a Terra (J2000). */
export interface StateVector {
  time: number;
  position: Vector;
  velocity: Vector;
}

export type Vector = [number, number, number];

const MINUTE = 60_000;
const BEFORE_MS = 8 * MINUTE;
const AFTER_MS = 4 * 60 * MINUTE;
const EARTH_RADIUS = 6378.137;
const FLATTENING = 1 / 298.257;
const RAD = Math.PI / 180;

/** Lê o arquivo público da NASA com a rota prevista da Estação Espacial. */
export function parseOrbit(text: string): StateVector[] {
  const orbit = text.split("\n").flatMap((line): StateVector[] => {
    const [date, ...numbers] = line.trim().split(/\s+/);
    const [x, y, z, vx, vy, vz] = numbers.map(Number);
    if (!/^\d{4}-\d\d-\d\dT/.test(date ?? "") || numbers.length !== 6 || numbers.some((n) => Number.isNaN(Number(n)))) {
      return [];
    }
    return [{ time: Date.parse(`${date}Z`), position: [x!, y!, z!], velocity: [vx!, vy!, vz!] }];
  });
  if (orbit.length === 0) throw new Error("A NASA respondeu a rota da estação em um formato desconhecido");
  return orbit;
}

export const stationTrack = (orbit: StateVector[], now: number): StationPoint[] =>
  orbit.filter(({ time }) => time >= now - BEFORE_MS && time <= now + AFTER_MS).map(toGround);

/** O ponto da Terra que está logo abaixo. */
export const toGround = ({ time, position, velocity }: StateVector): StationPoint => toGroundOfDate(toDate(position, time), Math.hypot(...velocity), time);

/** O mesmo, com a posição já no eixo de hoje. A velocidade é em km/s. */
export function toGroundOfDate([x, y, z]: Vector, speed: number, time: number): StationPoint {
  const days = time / 86_400_000 + 2440587.5 - 2451545;
  const radius = Math.hypot(x, y, z);
  const greenwich = 280.46061837 + 360.98564736629 * days;
  const longitude = (((Math.atan2(y, x) / RAD - greenwich + 180) % 360) + 360) % 360 - 180;
  const geocentric = Math.asin(z / radius);
  const latitude = geocentric + FLATTENING * (EARTH_RADIUS / radius) * Math.sin(2 * geocentric);
  const ground = EARTH_RADIUS * (1 - FLATTENING * Math.sin(geocentric) ** 2);
  return {
    time,
    longitude: Number(longitude.toFixed(3)),
    latitude: Number((latitude / RAD).toFixed(3)),
    altitudeKm: Math.round(radius - ground),
    speedKmh: Math.round(speed * 3600)
  };
}

/** O eixo da Terra balança devagar: corrige do ano 2000 para a data. */
export function toDate([x, y, z]: Vector, time: number): Vector {
  const centuries = (time / 86_400_000 + 2440587.5 - 2451545) / 36_525;
  const angle = (2306.2181 / 3600) * RAD * centuries;
  const tilt = (2004.3109 / 3600) * RAD * centuries;
  const x1 = x * Math.cos(angle) - y * Math.sin(angle);
  const y1 = x * Math.sin(angle) + y * Math.cos(angle);
  const x2 = x1 * Math.cos(tilt) - z * Math.sin(tilt);
  const z2 = x1 * Math.sin(tilt) + z * Math.cos(tilt);
  return [x2 * Math.cos(angle) - y1 * Math.sin(angle), x2 * Math.sin(angle) + y1 * Math.cos(angle), z2];
}

/** Posição entre dois pontos da rota, usando também a velocidade em cada um (curva de Hermite). */
export function interpolate(from: StateVector, to: StateVector, time: number): Vector {
  const span = (to.time - from.time) / 1000;
  const t = (time - from.time) / 1000 / span;
  const [a, b] = [(1 + 2 * t) * (1 - t) ** 2, t * (1 - t) ** 2 * span];
  const [c, d] = [t * t * (3 - 2 * t), t * t * (t - 1) * span];
  return from.position.map((p, i) => a * p + b * from.velocity[i]! + c * to.position[i]! + d * to.velocity[i]!) as Vector;
}
