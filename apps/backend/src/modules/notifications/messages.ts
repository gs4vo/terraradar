import { WeatherAlert } from "../alerts/alerts.types";
import { Forecast } from "../forecast/forecast.types";

export interface Message {
  title: string;
  body: string;
  /** Uma notificação nova com a mesma etiqueta toma o lugar da anterior. */
  tag: string;
}

/** Os mesmos limites da tela: chuva provável a partir de 50%, e horas vizinhas com 40% entram no período. */
const LIKELY = 50;
const NEARLY = 40;
const LEVELS = { 1: "Perigo potencial", 2: "Perigo", 3: "Grande perigo" } as const;

/** Data e hora no relógio da cidade: "2026-12-24T07:05". */
export const localTime = (now: number, utcOffsetSeconds: number) =>
  new Date(now + utcOffsetSeconds * 1000).toISOString().slice(0, 16);

export function rainMessage(city: string, forecast: Forecast, now: number): Message | null {
  const local = localTime(now, forecast.utcOffsetSeconds);
  const hours = forecast.hours.filter(({ time }) => time.slice(0, 10) === local.slice(0, 10) && time.slice(0, 13) >= local.slice(0, 13));
  const peak = hours.findIndex((hour) => hour.rainChance >= LIKELY);
  if (peak < 0) return null;

  let first = peak;
  while (first > 0 && hours[first - 1]!.rainChance >= NEARLY) first -= 1;
  let last = peak;
  while (last < hours.length - 1 && hours[last + 1]!.rainChance >= NEARLY) last += 1;
  const from = Number(hours[first]!.time.slice(11, 13));
  const to = Number(hours[last]!.time.slice(11, 13)) + 1;
  const chance = Math.max(...hours.slice(first, last + 1).map((hour) => hour.rainChance));
  return {
    title: `Vai chover hoje em ${city}`,
    body: `Chuva provável das ${from}h ${to === 24 ? "à meia-noite" : `às ${to}h`}, com chance de até ${chance}%.`,
    tag: "chuva"
  };
}

/** Um aviso só, com o mais importante primeiro. Recebe os avisos já em ordem de importância. */
export function alertMessage(city: string, alerts: WeatherAlert[], now: number, utcOffsetSeconds: number): Message | null {
  const [first, ...others] = [...alerts].sort((a, b) => b.level - a.level);
  if (!first) return null;
  const when = (iso: string) => {
    const time = localTime(Date.parse(iso), utcOffsetSeconds);
    const days = Math.round((Date.parse(time.slice(0, 10)) - Date.parse(localTime(now, utcOffsetSeconds).slice(0, 10))) / 86_400_000);
    const day = days === 0 ? "hoje" : days === 1 ? "amanhã" : `dia ${Number(time.slice(8, 10))}`;
    const minutes = time.slice(14, 16);
    return `${day}, ${Number(time.slice(11, 13))}h${minutes === "00" ? "" : minutes}`;
  };
  const start = Date.parse(first.starts) > now ? `De ${when(first.starts)} até` : "Até";
  const more = others.length > 0 ? ` E mais ${others.length} ${others.length === 1 ? "aviso" : "avisos"}.` : "";
  return {
    title: `${LEVELS[first.level]} em ${city}: ${first.title.toLowerCase()}`,
    body: `${start} ${when(first.ends)}.${more} Toque para ver o que fazer. Fonte: INMET.`,
    tag: "aviso"
  };
}
