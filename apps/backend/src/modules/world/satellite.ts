import { SatelliteFrame } from "./world.types";

const API = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best";
const LAYER = "GOES-East_ABI_GeoColor";
const GRID = "GoogleMapsCompatible_Level7";
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const HOURS_BACK = 10;
/** O filme: uma foto por hora. */
const FRAMES = 6;

const stamp = (time: number) => `${new Date(time).toISOString().slice(0, 19)}Z`;

/** Pergunta à NASA quais fotos do satélite GOES-19 já estão prontas. */
export const satelliteTimesUrl = (now: number) =>
  `${API}/1.0.0/${LAYER}/default/${GRID}/all/${stamp(now - HOURS_BACK * HOUR)}--${stamp(now)}.xml`;

/** A resposta traz intervalos "início/fim/PT10M", com falhas entre eles. */
export function toFrames(xml: string): SatelliteFrame[] {
  const ranges = [...xml.matchAll(/(\d{4}-\d\d-\d\dT[\d:]+Z)\/(\d{4}-\d\d-\d\dT[\d:]+Z)\/PT(\d+)M/g)];
  const times = ranges.flatMap(([, from, to, step]) => {
    const list: number[] = [];
    for (let time = Date.parse(from!); time <= Date.parse(to!) && list.length < 500; time += Number(step) * MINUTE) list.push(time);
    return list;
  });
  const last = Math.max(...times);
  if (!Number.isFinite(last)) throw new Error("A NASA respondeu as fotos de satélite em um formato desconhecido");

  const chosen = new Set<number>();
  for (let index = 0; index < FRAMES; index += 1) {
    const wanted = last - index * HOUR;
    const nearest = times.reduce((best, time) => (Math.abs(time - wanted) < Math.abs(best - wanted) ? time : best), last);
    if (Math.abs(nearest - wanted) <= 20 * MINUTE) chosen.add(nearest);
  }
  return [...chosen]
    .sort((a, b) => a - b)
    .map((time) => ({ time, tiles: `${API}/${LAYER}/default/${stamp(time)}/${GRID}/{z}/{y}/{x}.png` }));
}
