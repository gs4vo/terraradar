import { alertPeriod, hasStarted, LEVEL_NAMES } from "./alerts";
import { AlertLevel, WorldEvent, WorldEventKind } from "./types";

export type EventFilter = WorldEventKind | "all";
/** Em dias. Com 30, o mapa vira um filme do mês. */
export type Period = 1 | 7 | 30;

const DAY = 86_400_000;
const BRASILIA_SECONDS = -3 * 3600;

/** Na ordem dos botões da tela. */
export const KINDS: Record<WorldEventKind, { label: string; color: string; symbol: string; source: string }> = {
  tsunami: {
    label: "Tsunami",
    color: "#a3142c",
    source: "NOAA",
    symbol:
      '<path d="M3 17c0-8 5-12 11-12 4 0 6 2 6 5-3-2-6-1-6 2 0 2 2 3 7 3M3 20.5c2 0 2-1 4.5-1s2.5 1 4.5 1 2.5-1 4.5-1 2.5 1 4.5 1" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>'
  },
  alert: {
    label: "Avisos no Brasil",
    color: "#ff9a3d",
    source: "INMET",
    symbol:
      '<path d="M12 4L21.5 20H2.500zM12 10v4.500M12 17.200v.1" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
  },
  quake: { label: "Terremotos", color: "#d8402f", source: "USGS", symbol: "" },
  storm: {
    label: "Ciclones",
    color: "#2868c7",
    source: "NASA",
    symbol:
      '<path d="M12 8a4 4 0 1 1-4 4c0-6 5-9 11-8-5 0-7 2-7 4zm0 8a4 4 0 0 0 4-4c0 6-5 9-11 8 5 0 7-2 7-4z" fill="#fff"/>'
  },
  flood: {
    label: "Enchentes",
    color: "#0f7f8c",
    source: "GDACS",
    symbol:
      '<path d="M4 12l8-7 8 7M7 10v4M17 10v4M3 17c2 0 2-1 4.5-1s2.5 1 4.5 1 2.5-1 4.5-1 2.5 1 4.5 1M3 21c2 0 2-1 4.5-1s2.5 1 4.5 1 2.5-1 4.5-1 2.5 1 4.5 1" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
  },
  drought: {
    label: "Secas",
    color: "#8a6a1f",
    source: "GDACS",
    symbol:
      '<path d="M3 6h18M12 6l-2 5 4 3-2 6M10 11l-6 3M14 14l6-2" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
  },
  volcano: {
    label: "Vulcões",
    color: "#a34b06",
    source: "NASA",
    symbol: '<path d="M9 10h6l6 11H3zM11 8c-3-3 2-3 0-6M14 8c3-2-1-3 1-5" fill="#fff" stroke="#fff"/>'
  },
  fire: {
    label: "Incêndios",
    color: "#b52a62",
    source: "NASA",
    symbol:
      '<path d="M12 2c1 5 6 7 6 13a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-3 2-6 1-10z" fill="#fff"/>'
  }
};

export const quakeColor = (magnitude: number) =>
  magnitude < 4.5 ? "#c98a00" : magnitude < 5 ? "#d96c12" : magnitude < 6 ? "#d8402f" : "#a3142c";

/** As cores do INMET: amarelo, laranja e vermelho. */
export const ALERT_COLORS: Record<AlertLevel, string> = { 1: "#ffdf5e", 2: "#ff9a3d", 3: "#c4201f" };
const IMPACT: Record<AlertLevel, string> = { 1: "Baixa", 2: "Moderada", 3: "Alta" };

export const eventColor = (event: WorldEvent) =>
  event.kind === "quake" ? quakeColor(event.magnitude ?? 0) : event.kind === "alert" ? ALERT_COLORS[event.level ?? 1] : KINDS[event.kind].color;

export const magnitudeText = (magnitude = 0) => magnitude.toFixed(1).replace(".", ",");

/** Um aviso que já começou (os outros valem a partir de amanhã, por exemplo). */
export const isActive = (event: WorldEvent, now: number) => hasStarted({ starts: event.starts ?? event.time }, now);

/** O que vem primeiro na lista e por cima no mapa. */
export function importance(event: WorldEvent, now = Date.now()): number {
  const level = event.level ?? 1;
  switch (event.kind) {
    case "tsunami":
      return 20 + level;
    case "alert":
      return isActive(event, now) ? 4.5 + level * 1.2 : 3 + level * 0.5;
    case "flood":
      return 4.6 + level * 0.8;
    case "drought":
      return 3.9 + level * 0.7;
    case "quake":
      return event.magnitude ?? 0;
    case "storm":
      return event.ended ? 4.7 : 7;
    case "volcano":
      return 5.75;
    case "fire":
      return 5.4;
  }
}

/** Vulcões e incêndios seguem abertos por semanas, assim como um ciclone ativo: o período só filtra o resto. */
export const isInPeriod = (event: WorldEvent, period: Period, now: number) =>
  // Os avisos olham para a frente: os que valem agora ou começam dentro do período.
  (event.kind === "alert" && Date.parse(event.ends!) > now && Date.parse(event.time) <= now + period * DAY) ||
  event.kind === "drought" ||
  event.kind === "volcano" ||
  event.kind === "fire" ||
  (event.kind === "storm" && !event.ended) ||
  (event.kind !== "alert" && now - Date.parse(event.time) <= period * DAY);

export const sortEvents = (events: WorldEvent[], now = Date.now()) =>
  [...events].sort((a, b) => importance(b, now) - importance(a, now) || Date.parse(b.time) - Date.parse(a.time));

const moment = (iso: string) =>
  new Date(iso)
    .toLocaleString("pt-BR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    .replace(".", "");
const calendarDay = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { timeZone: "UTC", day: "numeric", month: "long" });

export function ago(iso: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
  if (minutes < 60) return minutes < 2 ? "agora há pouco" : `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return hours < 48 ? `há ${hours} h` : `há ${Math.floor(hours / 24)} dias`;
}

export function stamp(event: WorldEvent, now: number): string {
  switch (event.kind) {
    case "alert":
      return alertTime(event, now);
    case "flood":
    case "drought":
      return `Desde ${calendarDay(event.starts!)}`;
    case "volcano":
    case "fire":
      return `Registro de ${calendarDay(event.time)}`;
    default:
      return `${moment(event.time)}, ${ago(event.time, now)}`;
  }
}

function alertTime({ starts, ends }: WorldEvent, now: number): string {
  const period = alertPeriod({ starts: starts!, ends: ends! }, now, BRASILIA_SECONDS);
  return period[0]!.toUpperCase() + period.slice(1);
}

export function subtitle(event: WorldEvent): string {
  if (event.kind === "alert") return LEVEL_NAMES[event.level ?? 1];
  if (event.kind === "storm") {
    if (event.ended) return "Já encerrado";
    return event.windKmh ? `Ativo, ventos de ${event.windKmh} km/h` : "Ativo";
  }
  return event.place ?? "";
}

const coordinate = (value: number, negative: string, positive: string) =>
  `${Math.abs(value).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}° ${value < 0 ? negative : positive}`;

export function facts(event: WorldEvent, all: WorldEvent[], now: number): Array<[label: string, value: string]> {
  const position: [string, string] = [
    "Posição",
    `${coordinate(event.latitude, "S", "N")}, ${coordinate(((((event.longitude + 180) % 360) + 360) % 360) - 180, "O", "L")}`
  ];
  const list: Array<[string, string]> = [];

  if (event.kind === "alert") return [["Quando", alertTime(event, now)]];
  if (event.kind === "tsunami") {
    if (event.magnitude) list.push(["Terremoto", `magnitude ${magnitudeText(event.magnitude)}`]);
    return [...list, ["Último boletim", `${moment(event.time)}, ${ago(event.time, now)}`], position];
  }
  if (event.kind === "flood" || event.kind === "drought") {
    return [
      ["Gravidade", IMPACT[event.level ?? 1]],
      ["Começou em", calendarDay(event.starts!)],
      ["Última atualização", calendarDay(event.time)]
    ];
  }

  if (event.kind === "quake") {
    list.push(["Quando", moment(event.time)], ["Faz quanto tempo", ago(event.time, now).replace(/^há /, "")]);
    if (event.depthKm !== undefined) {
      const type = event.depthKm < 70 ? "raso" : event.depthKm < 300 ? "intermediário" : "profundo";
      list.push(["Profundidade", `${event.depthKm} km, ${type}`]);
    }
    const cos = Math.cos((event.latitude * Math.PI) / 180);
    const near = all.filter((other) => {
      const dx = Math.abs(other.longitude - event.longitude);
      return (
        other.kind === "quake" &&
        other.id !== event.id &&
        Math.hypot(Math.min(dx, 360 - dx) * cos, other.latitude - event.latitude) < 3
      );
    }).length;
    // A lista de hoje não diz nada sobre a vizinhança de um terremoto de semanas atrás.
    if (now - Date.parse(event.time) < 7 * DAY) list.push(["Outros a até 330 km", `${near} em 7 dias`]);
  } else if (event.kind === "storm") {
    if (event.windKmh) list.push([event.ended ? "Últimos ventos" : "Ventos agora", `${event.windKmh} km/h`]);
    if (event.peakWindKmh) list.push(["Pico de ventos", `${event.peakWindKmh} km/h`]);
    list.push(["Última medição", moment(event.time)], ["Situação", event.ended ? "Encerrado" : "Ativo"]);
  } else {
    if (event.hectares) list.push(["Área queimada", `cerca de ${event.hectares.toLocaleString("pt-BR")} ha`]);
    list.push(["Registro da NASA", calendarDay(event.time)], ["Situação", "Evento em aberto"]);
  }
  return [...list, position];
}
