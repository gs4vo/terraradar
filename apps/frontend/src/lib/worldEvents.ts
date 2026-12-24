import { WorldEvent, WorldEventKind } from "./types";

export type EventFilter = WorldEventKind | "all";
export type Period = 1 | 7;

const DAY = 86_400_000;

export const KINDS: Record<WorldEventKind, { label: string; color: string; symbol: string }> = {
  quake: { label: "Terremotos", color: "#d8402f", symbol: "" },
  storm: {
    label: "Ciclones",
    color: "#2868c7",
    symbol:
      '<path d="M12 8a4 4 0 1 1-4 4c0-6 5-9 11-8-5 0-7 2-7 4zm0 8a4 4 0 0 0 4-4c0 6-5 9-11 8 5 0 7-2 7-4z" fill="#fff"/>'
  },
  volcano: {
    label: "Vulcões",
    color: "#a34b06",
    symbol: '<path d="M9 10h6l6 11H3zM11 8c-3-3 2-3 0-6M14 8c3-2-1-3 1-5" fill="#fff" stroke="#fff"/>'
  },
  fire: {
    label: "Incêndios",
    color: "#b52a62",
    symbol:
      '<path d="M12 2c1 5 6 7 6 13a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-3 2-6 1-10z" fill="#fff"/>'
  }
};

export const quakeColor = (magnitude: number) =>
  magnitude < 4.5 ? "#c98a00" : magnitude < 5 ? "#d96c12" : magnitude < 6 ? "#d8402f" : "#a3142c";

export const eventColor = (event: WorldEvent) =>
  event.kind === "quake" ? quakeColor(event.magnitude ?? 0) : KINDS[event.kind].color;

export const magnitudeText = (magnitude = 0) => magnitude.toFixed(1).replace(".", ",");

/** O que vem primeiro na lista e por cima no mapa. */
export function importance(event: WorldEvent): number {
  switch (event.kind) {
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
  event.kind === "volcano" ||
  event.kind === "fire" ||
  (event.kind === "storm" && !event.ended) ||
  now - Date.parse(event.time) <= period * DAY;

export const sortEvents = (events: WorldEvent[]) =>
  [...events].sort((a, b) => importance(b) - importance(a) || Date.parse(b.time) - Date.parse(a.time));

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

export const stamp = (event: WorldEvent, now: number) =>
  event.kind === "volcano" || event.kind === "fire"
    ? `Registro de ${calendarDay(event.time)}`
    : `${moment(event.time)}, ${ago(event.time, now)}`;

export function subtitle(event: WorldEvent): string {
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
    list.push(["Outros a até 330 km", `${near} em 7 dias`]);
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
