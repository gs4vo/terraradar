import { degreesBetween, Place, Point, travel } from "./sphere";
import { WorldEvent } from "./types";

/** A partir daqui os aparelhos do mundo todo registram o tremor. */
const MAGNITUDE = 5.5;
/** Perto disto dá para sentir de verdade. */
const FELT_DEGREES = 15;
const MINUTE = 60_000;

/** Ondas de superfície, as mais fortes para quem está longe: 3,8 km por segundo. */
const SLOW_MINUTES_PER_DEGREE = 111.195 / 3.8 / 60;
/** Tempo das primeiras ondas, por dentro da Terra: [graus de distância, minutos]. */
const FAST: Array<[number, number]> = [[0, 0], [10, 2.4], [20, 4.6], [30, 6.2], [40, 7.6], [50, 8.9], [60, 10.1], [70, 11.2], [80, 12.2], [90, 13], [98, 13.6]];
/** Mais longe do que isso, o núcleo da Terra desvia as ondas, e as primeiras chegam só uns 20 minutos depois. */
const SHADOW = 98;
const THROUGH_CORE = 20;

export const LAST_MINUTE = Math.ceil(180 * SLOW_MINUTES_PER_DEGREE);

export const makesWaves = (event: WorldEvent) => event.kind === "quake" && (event.magnitude ?? 0) >= MAGNITUDE;

const between = (table: Array<[number, number]>, value: number) => {
  const next = table.findIndex(([x]) => x >= value);
  const [x1, y1] = table[next]!;
  const [x0, y0] = table[Math.max(0, next - 1)]!;
  return x1 === x0 ? y1 : y0 + ((y1 - y0) * (value - x0)) / (x1 - x0);
};

export const fastMinutes = (degrees: number) => (degrees > SHADOW ? THROUGH_CORE : between(FAST, degrees));
export const slowMinutes = (degrees: number) => degrees * SLOW_MINUTES_PER_DEGREE;

/** Quantos graus a onda mais forte já andou. */
export const slowDegrees = (minutes: number) => minutes / SLOW_MINUTES_PER_DEGREE;

export interface Arrivals {
  fast: number;
  slow: number;
  /** Perto o bastante para alguém ter sentido. */
  near: boolean;
}

/** Quando as ondas passam embaixo de um lugar, em milissegundos. */
export function arrivals(quake: WorldEvent, place: Place): Arrivals {
  const degrees = degreesBetween(quake, place);
  const start = Date.parse(quake.time);
  return { fast: start + fastMinutes(degrees) * MINUTE, slow: start + slowMinutes(degrees) * MINUTE, near: degrees < FELT_DEGREES };
}

/** O terremoto mais forte com ondas ainda atravessando o planeta. */
export const wavesNow = (events: WorldEvent[], now: number): WorldEvent | undefined =>
  events
    .filter((event) => makesWaves(event) && now >= Date.parse(event.time) && now - Date.parse(event.time) < LAST_MINUTE * MINUTE)
    .sort((a, b) => b.magnitude! - a.magnitude!)[0];

function ring(center: Place, degrees: number): Point[] {
  const points: Point[] = [];
  for (let direction = 0; direction <= 360; direction += 3) {
    const [x, y] = travel(center, direction, degrees);
    // Sem isto, a linha cortaria o mapa todo ao cruzar a linha internacional de data.
    const previous = points.at(-1)?.[0] ?? x;
    points.push([x + Math.round((previous - x) / 360) * 360, y]);
  }
  return points;
}

/** Até onde cada onda chegou depois de alguns minutos. */
export function wavefronts(center: Place, minutes: number): { fast?: Point[]; slow?: Point[] } {
  const slow = slowDegrees(minutes);
  const fast = minutes <= FAST.at(-1)![1] ? between(FAST.map(([x, y]) => [y, x]), minutes) : undefined;
  return {
    slow: slow > 0.1 && slow < 179.9 ? ring(center, slow) : undefined,
    fast: fast !== undefined && fast > 0.1 ? ring(center, fast) : undefined
  };
}
