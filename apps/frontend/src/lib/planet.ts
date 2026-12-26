import { Camera } from "./cameras";
import { Place } from "./sphere";

export interface Buoy extends Place {
  id: string;
  title: string;
  place: string;
  image: string;
  takenAt: string;
  waveMeters?: number;
  waterCelsius?: number;
  airCelsius?: number;
  windKmh?: number;
}

export interface GroundStation extends Place {
  id: string;
  name: string;
  place: string;
  about?: string;
  /** Quantas vezes o chão balança em relação ao normal dali. */
  level: number;
}

export interface GroundTrace {
  now: number;
  rate: number;
  chunks: Array<{ at: number; values: number[] }>;
}

export interface Asteroid {
  name: string;
  time: string;
  km: number;
  from: number;
  to: number;
  speedKmh: number;
}

export interface Fireball extends Place {
  id: string;
  time: string;
  kilotons: number;
  altitudeKm?: number;
  speedKmh?: number;
}

export interface SpaceRocks {
  asteroids: Asteroid[];
  fireballs: Fireball[];
}

export interface Curiosity {
  country: string;
  date?: string;
  articles: Array<{ title: string; about?: string; url: string }>;
}

export interface Person extends Place {
  id: string;
}

export interface RainReport extends Place {
  raining: boolean;
  at: number;
}

export interface Song {
  id: string;
  title: string;
  artist: string;
  at: number;
}

/** Os pontos novos do mapa usam a mesma peça das câmeras. */
export const mapPoint = (place: Place, id: string, title: string, icon: Camera["icon"]): Camera => ({
  id,
  title,
  icon,
  place: "",
  latitude: place.latitude,
  longitude: place.longitude,
  live: true,
  player: "",
  credit: "",
  url: ""
});

export const MOON_KM = 384_400;
const thousands = (value: number) => value.toLocaleString("pt-BR");

/** "543 mil km" ou "2,9 milhões de km". */
export const farText = (km: number) =>
  km >= 1_000_000 ? `${(km / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} ${km < 2_000_000 ? "milhão" : "milhões"} de km` : `${thousands(Math.round(km / 1000))} mil km`;

export function moonText(km: number): string {
  const times = km / MOON_KM;
  if (times < 0.95) return "mais perto que a Lua";
  if (times < 1.05) return "a mesma distância da Lua";
  return `${times.toLocaleString("pt-BR", { maximumFractionDigits: times < 3 ? 1 : 0 })} vezes a distância da Lua`;
}

/** Com o que o tamanho se parece. */
export function sizeText({ from, to }: Pick<Asteroid, "from" | "to">): string {
  const middle = (from + to) / 2;
  const like = middle < 4 ? "um carro" : middle < 9 ? "um caminhão" : middle < 20 ? "um ônibus" : middle < 45 ? "um avião grande" : middle < 120 ? "um campo de futebol" : "um arranha-céu";
  return `Entre ${from} e ${to} metros, do tamanho de ${like}`;
}

/** "hoje às 14h05", "amanhã às 7h05" ou "dia 30 de dezembro às 2h40", no horário do aparelho. */
export function whenText(time: number, now: number): string {
  const date = new Date(time);
  const midnight = (at: number) => new Date(at).setHours(0, 0, 0, 0);
  const days = Math.round((midnight(time) - midnight(now)) / 86_400_000);
  const day = days === 0 ? "hoje" : days === 1 ? "amanhã" : days === -1 ? "ontem" : `dia ${date.toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}`;
  return `${day} às ${date.getHours()}h${String(date.getMinutes()).padStart(2, "0")}`;
}

/** Hiroshima foi de uns 15 quilotons: dá uma régua para números que ninguém imagina. */
export function blastText(kilotons: number): string {
  const tons = kilotons * 1000;
  if (kilotons >= 15) return `Energia de ${Math.round(kilotons / 15)} ${kilotons < 22 ? "bomba" : "bombas"} de Hiroshima`;
  return `Energia de ${tons >= 1000 ? `${thousands(Math.round(tons / 100) / 10)} mil` : thousands(Math.round(tons / 10) * 10)} toneladas de dinamite`;
}

export function groundText(level: number): string {
  if (level >= 6) return "Tremendo forte agora";
  if (level >= 2.5) return "Mais agitado que o normal";
  return "Chão calmo, só o balanço de sempre";
}
