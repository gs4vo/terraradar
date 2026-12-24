import { Injectable } from "@nestjs/common";
import { HttpClientService } from "../../common/http/http-client.service";
import { AlertLevel } from "../alerts/alerts.types";
import { translateName } from "./translate";
import { WorldEvent } from "./world.types";

export interface GdacsFeature {
  geometry?: { coordinates?: unknown };
  properties?: {
    eventtype?: string;
    eventid?: number;
    alertlevel?: string;
    country?: string;
    fromdate?: string;
    todate?: string;
    url?: { report?: string };
  };
}

const API = "https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH";
const DAY = 86_400_000;
const LEVELS: Record<string, AlertLevel> = { green: 1, orange: 2, red: 3 };
const MAX_COUNTRIES = 3;

@Injectable()
export class GdacsProvider {
  constructor(private readonly http: HttpClientService) {}

  /** Enchentes e secas com registro nos últimos 7 dias. */
  async getDisasters(): Promise<WorldEvent[]> {
    const day = (offset: number) => new Date(Date.now() + offset * DAY).toISOString().slice(0, 10);
    const query = `eventlist=FL;DR&fromdate=${day(-7)}&todate=${day(1)}&alertlevel=green;orange;red`;
    const response = await this.http.getJson<{ features?: GdacsFeature[] }>(`${API}?${query}`, {
      timeoutMs: 30_000,
      headers: { "User-Agent": "TerraRadar/1.0" }
    });
    if (!Array.isArray(response.features)) {
      throw new Error("O GDACS respondeu em um formato desconhecido");
    }
    return response.features.flatMap(toDisaster);
  }
}

export function toDisaster(feature: GdacsFeature): WorldEvent[] {
  const { eventtype, eventid, alertlevel, country, fromdate, todate, url } = feature.properties ?? {};
  const [longitude, latitude] = Array.isArray(feature.geometry?.coordinates) ? feature.geometry.coordinates : [];
  const level = LEVELS[alertlevel?.toLowerCase() ?? ""];
  const starts = utc(fromdate);
  const time = utc(todate);
  if (!eventid || !level || !starts || !time || typeof longitude !== "number" || typeof latitude !== "number") {
    return [];
  }

  const flood = eventtype === "FL";
  // Secas leves são muitas e cobrem continentes inteiros: só entram as que preocupam.
  if (!flood && (eventtype !== "DR" || level < 2)) {
    return [];
  }
  return [
    {
      id: `gdacs-${eventid}`,
      kind: flood ? "flood" : "drought",
      title: flood ? "Enchente" : "Seca",
      place: countries(country ?? ""),
      time,
      starts,
      latitude,
      longitude,
      level,
      url: url?.report?.startsWith("https://") ? url.report : "https://www.gdacs.org/"
    }
  ];
}

function utc(date?: string): string | undefined {
  const time = Date.parse(`${date}Z`);
  return Number.isNaN(time) ? undefined : new Date(time).toISOString();
}

/** "Brasil, Bolívia, Colômbia e mais 5 países", com o Brasil na frente. */
export function countries(list: string): string | undefined {
  const names = list.split(",").flatMap((name) => (name.trim() ? [translateName(name.trim())] : []));
  names.sort((a, b) => Number(b === "Brasil") - Number(a === "Brasil"));
  const hidden = names.length - MAX_COUNTRIES;
  if (hidden <= 0) return names.join(", ") || undefined;
  return `${names.slice(0, MAX_COUNTRIES).join(", ")} e mais ${hidden} ${hidden === 1 ? "país" : "países"}`;
}
