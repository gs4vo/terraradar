import { Injectable } from "@nestjs/common";
import { HttpClientService } from "../../common/http/http-client.service";
import { optionalString } from "../../common/utils/records";
import { translatePlace } from "./translate";
import { WorldEvent } from "./world.types";

export interface UsgsFeature {
  id?: string;
  properties?: { mag?: number | null; place?: string | null; time?: number | null; url?: string | null; type?: string };
  geometry?: { coordinates?: number[] };
}

const PERIOD_MS = 7 * 86_400_000;

@Injectable()
export class UsgsProvider {
  constructor(private readonly http: HttpClientService) {}

  getQuakes(): Promise<WorldEvent[]> {
    return this.fetch(4, PERIOD_MS);
  }

  /** Só os mais fortes, para um período longo não lotar o mapa. */
  getPastQuakes(periodMs: number): Promise<WorldEvent[]> {
    return this.fetch(4.5, periodMs);
  }

  private async fetch(magnitude: number, periodMs: number): Promise<WorldEvent[]> {
    const url = new URL("https://earthquake.usgs.gov/fdsnws/event/1/query");
    url.searchParams.set("format", "geojson");
    url.searchParams.set("minmagnitude", String(magnitude));
    url.searchParams.set("orderby", "time");
    url.searchParams.set("limit", "1000");
    url.searchParams.set("starttime", new Date(Date.now() - periodMs).toISOString());

    const response = await this.http.getJson<{ features?: UsgsFeature[] }>(url.toString(), { timeoutMs: 15_000 });
    return (response.features ?? []).flatMap(toQuake);
  }
}

export function toQuake(feature: UsgsFeature): WorldEvent[] {
  const [longitude, latitude, depth] = feature.geometry?.coordinates ?? [];
  const { mag, place, time, url, type } = feature.properties ?? {};
  if (!feature.id || typeof longitude !== "number" || typeof latitude !== "number") {
    return [];
  }
  if (typeof mag !== "number" || typeof time !== "number" || (type && type !== "earthquake")) {
    return [];
  }

  const magnitude = Math.round(mag * 10) / 10;
  const name = optionalString(place);
  return [
    {
      id: feature.id,
      kind: "quake",
      title: `Terremoto de magnitude ${magnitude.toFixed(1).replace(".", ",")}`,
      place: name ? translatePlace(name) : undefined,
      time: new Date(time).toISOString(),
      latitude,
      longitude,
      url: optionalString(url) ?? "https://earthquake.usgs.gov/earthquakes/map/",
      magnitude,
      depthKm: typeof depth === "number" ? Math.max(0, Math.round(depth)) : undefined
    }
  ];
}
