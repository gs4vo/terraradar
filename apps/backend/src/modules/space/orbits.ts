import { toGroundOfDate, Vector } from "../world/station";
import { StationPoint } from "../world/world.types";

/** Elementos públicos da órbita, um satélite por pedido. O CelesTrak pede para não repetir em menos de 2 horas. */
export const orbitUrl = (catalog: number) => `https://celestrak.org/NORAD/elements/gp.php?CATNR=${catalog}&FORMAT=json`;
export const CRAFTS = { tiangong: 48274, hubble: 20580 } as const;
export type CraftId = keyof typeof CRAFTS;

export interface Elements {
  epoch: number;
  /** Voltas por dia, e quanto isso muda. */
  motion: number;
  motionDot: number;
  eccentricity: number;
  inclination: number;
  node: number;
  perigee: number;
  anomaly: number;
}

const RAD = Math.PI / 180;
const DAY = 86_400_000;
const STEP = 4 * 60_000;
const AHEAD = 4 * 60 * 60_000;
const BEFORE = 8 * 60_000;
const EARTH_RADIUS = 6378.137;
/** Força da gravidade da Terra, em km³/s². */
const GRAVITY = 398_600.4418;
/** Quanto a Terra é achatada: é o que faz o plano da órbita girar. */
const J2 = 1.08263e-3;

export function toElements(answer: unknown): Elements {
  const [raw] = Array.isArray(answer) ? (answer as Array<Record<string, number | string>>) : [];
  const read = (key: string) => Number(raw?.[key] ?? NaN);
  const elements = {
    epoch: Date.parse(`${String(raw?.EPOCH)}Z`),
    motion: read("MEAN_MOTION"),
    motionDot: read("MEAN_MOTION_DOT"),
    eccentricity: read("ECCENTRICITY"),
    inclination: read("INCLINATION") * RAD,
    node: read("RA_OF_ASC_NODE") * RAD,
    perigee: read("ARG_OF_PERICENTER") * RAD,
    anomaly: read("MEAN_ANOMALY") * RAD
  };
  if (Object.values(elements).some((value) => !Number.isFinite(value))) throw new Error("A órbita chegou em um formato desconhecido");
  return elements;
}

/** Onde o satélite está. Com elementos de poucos dias, o erro é de dezenas de quilômetros: some no tamanho do ícone. */
export function positionAt(elements: Elements, time: number): { position: Vector; speed: number } {
  const days = (time - elements.epoch) / DAY;
  const n = (elements.motion * 2 * Math.PI) / DAY;
  const a = Math.cbrt(GRAVITY / (n * 1000) ** 2);
  const e = elements.eccentricity;
  const cos = Math.cos(elements.inclination);
  const drift = 1.5 * J2 * (EARTH_RADIUS / (a * (1 - e * e))) ** 2 * n * DAY * days;
  const node = elements.node - drift * cos;
  const perigee = elements.perigee + drift * (2 - 2.5 * Math.sin(elements.inclination) ** 2);
  const mean = elements.anomaly + 2 * Math.PI * (elements.motion * days + elements.motionDot * days * days);
  // A órbita é quase um círculo: três termos bastam.
  const truth = mean + 2 * e * Math.sin(mean) + 1.25 * e * e * Math.sin(2 * mean);
  const radius = (a * (1 - e * e)) / (1 + e * Math.cos(truth));
  const along = perigee + truth;
  const [x, y] = [Math.cos(along), Math.sin(along)];
  return {
    position: [
      radius * (Math.cos(node) * x - Math.sin(node) * y * cos),
      radius * (Math.sin(node) * x + Math.cos(node) * y * cos),
      radius * y * Math.sin(elements.inclination)
    ],
    speed: Math.sqrt(GRAVITY * (2 / radius - 1 / a))
  };
}

export function orbitTrack(elements: Elements, now: number): StationPoint[] {
  const points: StationPoint[] = [];
  for (let time = now - BEFORE; time <= now + AHEAD; time += STEP) {
    const { position, speed } = positionAt(elements, time);
    points.push(toGroundOfDate(position, speed, time));
  }
  return points;
}
