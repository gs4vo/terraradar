import { Camera } from "./cameras";
import { whenText } from "./planet";
import { degreesBetween, Place } from "./sphere";
import { StationPoint } from "./types";

/** `time`: hora certa. `hour`: mais ou menos. `day` e `month`: só isso se sabe. `later`: nem isso. */
export type Precision = "time" | "hour" | "day" | "month" | "later";
export type LaunchStatus = "go" | "expected" | "undefined" | "hold" | "flying" | "success" | "failure";

export interface Launch extends Place {
  id: string;
  rocket: string;
  mission: string;
  about: string;
  company: string;
  place: string;
  time: string;
  precision: Precision;
  status: LaunchStatus;
  /** Transmissão oficial no YouTube. */
  video?: string;
}

export interface Astronaut {
  id: number;
  name: string;
  country?: string;
  commander: boolean;
  since?: string;
  photo?: string;
}

export interface Crew {
  station: "iss" | "tiangong";
  people: Astronaut[];
}

export interface EarthPhoto extends Place {
  time: string;
  image: string;
  small: string;
}

export interface AntennaSite extends Place {
  id: string;
  name: string;
  place: string;
  talks: Array<{ dish: string; craft: string; about: string; receiving: boolean; sending: boolean }>;
}

/** O que se move no globo junto com a Estação Espacial. */
export type CraftId = "tiangong" | "hubble";
export type Orbits = Partial<Record<CraftId, StationPoint[]>>;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Só promete a hora quando ela está mesmo marcada. */
export function launchWhen({ time, precision }: Pick<Launch, "time" | "precision">, now: number): string {
  const at = Date.parse(time);
  const utc = (options: Intl.DateTimeFormatOptions) => new Date(at).toLocaleDateString("pt-BR", { ...options, timeZone: "UTC" });
  if (precision === "time") return capital(whenText(at, now));
  if (precision === "hour") return capital(whenText(at, now).replace(/ às (\d+h)\d+$/, ", por volta das $1"));
  if (precision === "day") return `${capital(utc({ day: "numeric", month: "long" }))}, sem hora marcada`;
  return precision === "month" ? `Em ${utc({ month: "long" })}, sem dia marcado` : "Ainda sem data";
}

export const isDone = ({ status }: Pick<Launch, "status">) => status === "success" || status === "failure";

const STATUS: Partial<Record<LaunchStatus, string>> = {
  expected: "Horário ainda pode mudar",
  undefined: "Data ainda não confirmada",
  hold: "Contagem parada agora",
  flying: "Subindo agora",
  success: "Subiu com sucesso",
  failure: "Não chegou ao espaço"
};
export const statusText = ({ status }: Pick<Launch, "status">) => STATUS[status];

/** Os que ainda vão subir, e os que acabaram de subir por último. */
export function sortLaunches(launches: Launch[]): Launch[] {
  const order = (launch: Launch) => Date.parse(launch.time) + (launch.precision === "month" || launch.precision === "later" ? DAY : 0);
  const sorted = [...launches].sort((a, b) => order(a) - order(b));
  return [...sorted.filter((launch) => !isDone(launch)), ...sorted.filter(isDone).reverse()];
}

/** De mais de um foguete na mesma base, só um cabe no globo: o escolhido ou o próximo. */
export function bySite(launches: Launch[], picked?: string): Launch[] {
  const sites = new Map<string, Launch>();
  for (const launch of launches) {
    const key = `${Math.round(launch.latitude)},${Math.round(launch.longitude)}`;
    if (!sites.has(key) || launch.id === picked) sites.set(key, launch);
  }
  return [...sites.values()];
}

/** Dias, horas, minutos e segundos até o foguete subir. Só com hora marcada, e enquanto não passou. */
export function countdown({ time, precision, status }: Launch, now: number): Array<[number, string]> | undefined {
  const left = Math.floor((Date.parse(time) - now) / 1000);
  if (precision !== "time" || status === "hold" || left <= 0) return undefined;
  const parts: Array<[number, string]> = [
    [Math.floor(left / 86_400), "dias"],
    [Math.floor(left / 3600) % 24, "horas"],
    [Math.floor(left / 60) % 60, "min"],
    [left % 60, "seg"]
  ];
  return parts[0]![0] > 0 ? parts : parts.slice(1);
}

/** Perto da hora, a transmissão oficial está no ar. */
export const onAir = ({ time, video, precision }: Launch, now: number) =>
  video !== undefined && precision === "time" && now > Date.parse(time) - 45 * MINUTE && now < Date.parse(time) + 90 * MINUTE;

/** As câmeras que mostram a base deste foguete. */
export const padCameras = (launch: Place, cameras: Camera[]) =>
  cameras.filter((camera) => camera.kind === "space" && !camera.orbit && degreesBetween(launch, camera) < 0.6);

const countries = new Intl.DisplayNames("pt-BR", { type: "region" });
export const countryName = (code?: string) => (code && /^[A-Z]{2}$/.test(code) ? countries.of(code) : undefined);

export function upText(since: string | undefined, now: number): string | undefined {
  const days = Math.floor((now - Date.parse(since ?? "")) / DAY);
  if (!Number.isFinite(days) || days < 0) return undefined;
  return days === 0 ? "Chegou hoje" : `Há ${days} ${days === 1 ? "dia" : "dias"} lá`;
}

/** Várias antenas costumam ouvir a mesma nave juntas. */
export function talksByCraft({ talks }: Pick<AntennaSite, "talks">) {
  const crafts = new Map<string, { craft: string; about: string; dishes: string[]; receiving: boolean; sending: boolean }>();
  for (const { craft, about, dish, receiving, sending } of talks) {
    const known = crafts.get(craft) ?? { craft, about, dishes: [], receiving: false, sending: false };
    crafts.set(craft, { ...known, dishes: [...known.dishes, dish], receiving: known.receiving || receiving, sending: known.sending || sending });
  }
  return [...crafts.values()];
}

export const talkText = ({ receiving, sending }: { receiving: boolean; sending: boolean }) =>
  receiving && sending ? "Conversando agora" : receiving ? "Recebendo dados agora" : sending ? "Mandando ordens agora" : "Procurando o sinal";
