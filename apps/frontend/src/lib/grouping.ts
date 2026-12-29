import { onSphere, Spot } from "../world/projector";
import { WorldEvent } from "./types";
import { eventColor, importance, isActive } from "./worldEvents";

export interface Group {
  lead: WorldEvent;
  items: WorldEvent[];
}

/** Menos que isto não vira um amontoado: cada um aparece sozinho. */
const FEWEST = 4;

/** O que nunca se esconde dentro de um amontoado, e ganha um ícone mesmo de longe. */
export const isStrong = (event: WorldEvent) =>
  event.kind === "tsunami" ||
  (event.kind === "storm" && !event.ended) ||
  (event.kind === "alert" && event.level === 3) ||
  (event.kind === "quake" && (event.magnitude ?? 0) >= 5.7) ||
  (event.kind === "flood" && (event.level ?? 1) >= 2);

/** Junta os eventos que ficariam um em cima do outro. A conta é feita na Terra, e não na tela: nada pisca ao girar. */
export function groupEvents(events: WorldEvent[], reachDegrees: number, selectedId?: string): Group[] {
  const near = Math.cos((Math.min(70, reachDegrees) * Math.PI) / 180);
  const alone = events.filter((event) => isStrong(event) || event.id === selectedId);
  let rest = events.filter((event) => !alone.includes(event)).map((event) => ({ event, spot: onSphere(event) }));
  const close = (a: Spot, b: Spot) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > near;
  const groups: Group[] = alone.map((event) => ({ lead: event, items: [event] }));
  while (rest.length > 0) {
    const [first] = rest;
    const around = rest.filter(({ spot }) => close(spot, first!.spot));
    const items = around.length >= FEWEST ? around : [first!];
    groups.push({ lead: first!.event, items: items.map(({ event }) => event) });
    rest = rest.filter((entry) => !items.includes(entry));
  }
  return groups;
}

export interface Highlight {
  event: WorldEvent;
  color: string;
}

/** Um destaque por tipo: cinco terremotos seguidos não contariam o mundo. */
export function highlights(events: WorldEvent[], now: number, most = 5): Highlight[] {
  const best = new Map<string, WorldEvent>();
  for (const event of events) {
    if (event.kind === "alert" && !isActive(event, now)) continue;
    const other = best.get(event.kind);
    if (!other || importance(event, now) > importance(other, now)) best.set(event.kind, event);
  }
  return [...best.values()]
    .sort((a, b) => importance(b, now) - importance(a, now))
    .slice(0, most)
    .map((event) => ({ event, color: eventColor(event) }));
}
