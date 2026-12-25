import { Camera, STATION_CAMERA } from "./cameras";
import { contains } from "./shapes";
import { degreesBetween, EARTH_KM, Place } from "./sphere";
import { WorldEvent } from "./types";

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
