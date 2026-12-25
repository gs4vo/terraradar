import { Camera, STATION_CAMERA } from "./cameras";
import { contains } from "./shapes";
import { degreesBetween, EARTH_KM, Place } from "./sphere";
import { WorldEvent } from "./types";
import { isActive } from "./worldEvents";

export interface Nearby {
  camera: Camera;
  /** Vazio quando a câmera está dentro da área de um aviso. */
  km?: number;
}

/** Mais longe que isto, a câmera já mostra outro lugar. */
const REACH_KM = 100;

export const kmBetween = (a: Place, b: Place) => (degreesBetween(a, b) * Math.PI * EARTH_KM) / 180;

const inside = (area: NonNullable<WorldEvent["area"]>, place: Place) =>
  area.some(([outer, ...holes]) => outer !== undefined && contains(outer, place) && !holes.some((hole) => contains(hole, place)));

/** As câmeras que mostram o lugar do evento: dentro da área do aviso, ou as mais próximas do ponto. */
export function nearby(event: Pick<WorldEvent, "area" | "latitude" | "longitude">, cameras: Camera[]): Nearby[] {
  const all = [...new Map(cameras.map((camera) => [camera.id, camera])).values()].filter(({ id }) => id !== STATION_CAMERA);
  const { area } = event;
  if (area) {
    const found = all.filter((camera) => inside(area, camera));
    return [...found.filter(({ live }) => live), ...found.filter(({ live }) => !live)].map((camera) => ({ camera }));
  }
  return all
    .map((camera) => ({ camera, km: kmBetween(event, camera) }))
    .filter(({ km }) => km <= REACH_KM)
    .sort((a, b) => a.km - b.km);
}

/** Uma seca cobre países inteiros: o ponto dela no mapa não quer dizer nada para uma câmera. */
export const hasPlace = (event: WorldEvent) => event.kind !== "drought";

/** Até aqui, um evento ainda conta como perto de um lugar tocado no mapa. */
const EVENT_REACH_KM = 500;

export interface NearEvent {
  event: WorldEvent;
  /** Vazio quando o lugar está dentro da área de um aviso. */
  km?: number;
}

/** O que acontece em volta de um lugar. Sem nada por perto, o evento mais próximo do mundo. */
export function eventsNear(place: Place, events: WorldEvent[], now: number): NearEvent[] {
  const warnings = events.filter((event) => event.area && isActive(event, now) && inside(event.area, place)).map((event) => ({ event }));
  const others = events
    .filter((event) => !event.area && hasPlace(event))
    .map((event) => ({ event, km: kmBetween(place, event) }))
    .sort((a, b) => a.km - b.km);
  const near = others.filter(({ km }) => km <= EVENT_REACH_KM);
  const found = [...warnings, ...near].slice(0, 6);
  return found.length > 0 ? found : others.slice(0, 1);
}
