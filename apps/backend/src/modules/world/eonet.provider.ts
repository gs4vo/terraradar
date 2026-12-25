import { Injectable } from "@nestjs/common";
import { HttpClientService } from "../../common/http/http-client.service";
import { translatePlace } from "./translate";
import { PastEvent, WorldEvent } from "./world.types";

export interface EonetEvent {
  id?: string;
  title?: string;
  closed?: string | null;
  categories?: Array<{ id?: string }>;
  geometry?: Array<{
    date?: string;
    type?: string;
    coordinates?: unknown;
    magnitudeValue?: number | null;
    magnitudeUnit?: string | null;
  }>;
}

const API = "https://eonet.gsfc.nasa.gov/api/v3/events";
const STORM_VISIBLE_MS = 8 * 86_400_000;
const KNOT_KMH = 1.852;
const ACRE_HECTARES = 0.404686;

const STORM_NAMES: Array<[RegExp, string]> = [
  [/^(?:Post-)?Tropical Cyclone /i, "Ciclone tropical "],
  [/^Super Typhoon /i, "Supertufão "],
  [/^Typhoon /i, "Tufão "],
  [/^Hurricane /i, "Furacão "],
  [/^Tropical Storm /i, "Tempestade tropical "],
  [/^Subtropical Storm /i, "Tempestade subtropical "],
  [/^Tropical Depression /i, "Depressão tropical "]
];

@Injectable()
export class EonetProvider {
  constructor(private readonly http: HttpClientService) {}

  async getStorms(): Promise<WorldEvent[]> {
    return this.fetch("category=severeStorms&status=all&days=20", toStorm);
  }

  async getLandEvents(): Promise<WorldEvent[]> {
    return this.fetch("category=volcanoes,wildfires&status=open&days=45", toLandEvent);
  }

  /** Ciclones e vulcões registrados nos últimos dias, inclusive os que já acabaram. */
  getPast(days: number): Promise<PastEvent[]> {
    return this.fetch(`category=severeStorms,volcanoes&status=all&days=${days}`, toPast);
  }

  private async fetch<T extends WorldEvent>(query: string, convert: (event: EonetEvent) => T[]): Promise<T[]> {
    const response = await this.http.getJson<{ events?: EonetEvent[] }>(`${API}?${query}`, { timeoutMs: 30_000 });
    return (response.events ?? []).flatMap((event) => convert(event));
  }
}

interface Fix {
  date: string;
  position: [number, number];
  value?: number;
  unit?: string;
}

function fixes(event: EonetEvent): Fix[] {
  return (event.geometry ?? [])
    .flatMap((geometry): Fix[] => {
      const [longitude, latitude] = Array.isArray(geometry.coordinates) ? geometry.coordinates : [];
      if (geometry.type !== "Point" || typeof longitude !== "number" || typeof latitude !== "number" || !geometry.date) {
        return [];
      }
      return [
        {
          date: geometry.date,
          position: [longitude, latitude],
          value: geometry.magnitudeValue ?? undefined,
          unit: geometry.magnitudeUnit ?? undefined
        }
      ];
    })
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
}

export const toPast = (event: EonetEvent): PastEvent[] =>
  event.categories?.some(({ id }) => id === "volcanoes")
    ? toLandEvent(event)
    : toStorm(event, 0).map((storm) => ({ ...storm, times: fixes(event).map(({ date }) => Date.parse(date)) }));

export function toStorm(event: EonetEvent, now = Date.now()): WorldEvent[] {
  const points = fixes(event);
  const last = points.at(-1);
  if (!event.id || !event.title || !last) {
    return [];
  }

  const ended = Boolean(event.closed);
  if (ended && now - Date.parse(last.date) > STORM_VISIBLE_MS) {
    return [];
  }

  const rule = STORM_NAMES.find(([pattern]) => pattern.test(event.title!));
  const winds = points.flatMap((point) => (point.unit === "kts" && point.value ? [point.value * KNOT_KMH] : []));
  return [
    {
      id: event.id,
      kind: "storm",
      title: rule ? event.title.replace(rule[0], rule[1]) : event.title,
      time: last.date,
      latitude: last.position[1],
      longitude: last.position[0],
      url: `${API}/${event.id}`,
      windKmh: last.unit === "kts" && last.value ? Math.round(last.value * KNOT_KMH) : undefined,
      peakWindKmh: winds.length > 0 ? Math.round(Math.max(...winds)) : undefined,
      ended,
      track: unwrap(points.map((point) => point.position))
    }
  ];
}

/** Evita que a rota dê a volta ao mundo ao cruzar a linha internacional de data. */
function unwrap(track: Array<[number, number]>): Array<[number, number]> {
  let previous: number | undefined;
  return track.map(([longitude, latitude]) => {
    let value = longitude;
    if (previous !== undefined) {
      while (value - previous > 180) value -= 360;
      while (value - previous < -180) value += 360;
    }
    previous = value;
    return [value, latitude];
  });
}

export function toLandEvent(event: EonetEvent): WorldEvent[] {
  const last = fixes(event).at(-1);
  if (!event.id || !event.title || !last) {
    return [];
  }

  const volcano = event.categories?.some((category) => category.id === "volcanoes") ?? false;
  // Queimadas controladas ("Prescribed Fire", "RX") são planejadas: mostrar como incêndio seria enganoso.
  if (!volcano && /prescribed|\brx\b/i.test(event.title)) {
    return [];
  }

  const [rawName = event.title, ...rest] = event.title.split(", ");
  const place = rest.length > 0 ? translatePlace(rest.join(", ")) : undefined;
  const base = {
    id: event.id,
    place,
    time: last.date,
    latitude: last.position[1],
    longitude: last.position[0],
    url: `${API}/${event.id}`
  };

  if (volcano) {
    return [{ ...base, kind: "volcano", title: `Vulcão ${rawName.replace(/ Volcano$/i, "")}` }];
  }
  return [
    {
      ...base,
      kind: "fire",
      title: `Incêndio ${rawName.replace(/^Wildfire /i, "").replace(/ (?:Wild)?Fire$/i, "")}`,
      hectares: last.unit === "acres" && last.value ? Math.round(last.value * ACRE_HECTARES) : undefined
    }
  ];
}
