import { WeatherAlert } from "../alerts/alerts.types";
import { Forecast } from "../forecast/forecast.types";
import { Launch } from "../space/launches";
import { LaunchReminder } from "./subscriptions.store";
import { WorldEvent } from "../world/world.types";

export interface Message {
  title: string;
  body: string;
  /** Uma notificação nova com a mesma etiqueta toma o lugar da anterior. */
  tag: string;
  /** Página que abre ao tocar; sem ela, a do clima. */
  url?: string;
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

/** Um terremoto assim acontece umas 40 vezes por ano: mais ou menos uma notificação por semana. */
const WAVE_MAGNITUDE = 6.5;
/** Mais perto do que isto dá para sentir de verdade, e a mensagem de curiosidade não cabe. */
const FAR_KM = 2000;
/** Velocidade das ondas de superfície, as mais fortes para quem está longe. */
const WAVE_KM_PER_MINUTE = 3.8 * 60;
const MIN_WAIT = 4;

export function distanceKm(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.latitude - a.latitude) * rad) / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(((b.longitude - a.longitude) * rad) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** O terremoto mais forte cujas ondas ainda vão passar embaixo da cidade. */
export function waveMessage(city: { name: string; latitude: number; longitude: number }, quakes: WorldEvent[], now: number): (Message & { quake: string }) | null {
  const [coming] = quakes
    .filter((event) => event.kind === "quake" && (event.magnitude ?? 0) >= WAVE_MAGNITUDE)
    .map((quake) => {
      const km = distanceKm(quake, city);
      return { quake, km, minutes: Math.round((Date.parse(quake.time) - now) / 60_000 + km / WAVE_KM_PER_MINUTE) };
    })
    .filter(({ km, minutes }) => km >= FAR_KM && minutes >= MIN_WAIT)
    .sort((a, b) => b.quake.magnitude! - a.quake.magnitude!);
  if (!coming) return null;
  const { quake, minutes } = coming;
  return {
    title: `Um terremoto vai passar embaixo de ${city.name}`,
    body: `As ondas do tremor de magnitude ${quake.magnitude!.toFixed(1).replace(".", ",")}${quake.place ? ` (${quake.place})` : ""} chegam em uns ${minutes} minutos. Você não vai sentir nada. Toque para ver no globo.`,
    tag: "ondas",
    url: "/mundo",
    quake: quake.id
  };
}

/** O servidor confere de 5 em 5 minutos: o aviso sai entre 10 e 15 minutos antes. */
const LAUNCH_SOON = 15;
/** Uma mudança menor que isto a contagem na tela já mostra. */
const LAUNCH_MOVED = 30;
/** Longe da data os horários mudam muito, e ninguém está esperando ainda. */
const LAUNCH_NEAR = 36 * 60;

const launchUrl = (id: string) => `/mundo?foguete=${id}`;

/** O que dizer sobre um foguete lembrado, e como o lembrete fica depois. Sem lembrete, acabou. */
export function launchMessage(
  reminder: LaunchReminder,
  launch: Launch | undefined,
  now: number,
  utcOffsetSeconds: number
): { message?: Message; reminder?: LaunchReminder } {
  if (!launch) return { reminder: reminder.time && now - Date.parse(reminder.time) < 2 * 86_400_000 ? reminder : undefined };
  if (["flying", "success", "failure"].includes(launch.status)) return {};
  const time = Date.parse(launch.time);
  const minutes = Math.round((time - now) / 60_000);
  const before = reminder.time ? Date.parse(reminder.time) : time;
  const moved = Math.abs(time - before) / 60_000 >= LAUNCH_MOVED;
  const next: LaunchReminder = { id: reminder.id, time: moved || !reminder.time ? launch.time : reminder.time, told: moved ? false : reminder.told };
  const name = `${launch.rocket}${launch.mission ? ` (${launch.mission})` : ""}`;

  if (launch.precision === "time" && launch.status !== "hold" && !next.told && minutes > 0 && minutes <= LAUNCH_SOON) {
    return {
      message: { title: `O foguete sobe em ${minutes} ${minutes === 1 ? "minuto" : "minutos"}`, body: `${name}, de ${launch.place}. Toque para assistir.`, tag: `foguete-${launch.id}`, url: launchUrl(launch.id) },
      reminder: { ...next, told: true }
    };
  }
  if (moved && Math.min(before, time) - now < LAUNCH_NEAR * 60_000) {
    const local = localTime(time, utcOffsetSeconds);
    const day = `dia ${Number(local.slice(8, 10))}/${Number(local.slice(5, 7))}`;
    const when = launch.precision === "time" ? `Agora é ${day}, às ${Number(local.slice(11, 13))}h${local.slice(14, 16)}.` : "O novo horário ainda não foi marcado.";
    return { message: { title: "O lançamento mudou de horário", body: `${name}. ${when} Avisamos de novo na hora.`, tag: `foguete-${launch.id}`, url: launchUrl(launch.id) }, reminder: next };
  }
  return { reminder: next };
}
