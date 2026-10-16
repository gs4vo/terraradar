import { Injectable } from "@nestjs/common";
import { HttpClientService } from "../../common/http/http-client.service";
import { eonetBBoxParam } from "../../common/utils/bbox";
import { optionalNumber, optionalString } from "../../common/utils/records";
import { EventsProvider, EventsQuery, GlobalEvent, GlobalEventSource } from "./events.types";

interface EonetCategory {
  id?: string;
  title?: string;
}

interface EonetSource {
  id?: string;
  url?: string;
}

interface EonetGeometry {
  date?: string;
  type?: string;
  coordinates?: unknown;
  magnitudeValue?: number;
  magnitudeUnit?: string;
}

interface EonetEvent {
  id?: string;
  title?: string;
  description?: string;
  link?: string;
  closed?: string | null;
  categories?: EonetCategory[];
  sources?: EonetSource[];
  geometry?: EonetGeometry[];
}

interface EonetResponse {
  events?: EonetEvent[];
}

@Injectable()
export class EonetProvider implements EventsProvider {
  constructor(private readonly http: HttpClientService) {}

  async getEvents(query: EventsQuery): Promise<GlobalEvent[]> {
    const url = this.createBaseUrl(query.days, query.limit, query.category);
    url.searchParams.set("bbox", eonetBBoxParam(query.bbox));
    return this.fetchEvents(url);
  }

  async getOpenEvents(days: number, limit: number): Promise<GlobalEvent[]> {
    const url = this.createBaseUrl(days, limit);
    return this.fetchEvents(url);
  }

  private createBaseUrl(days: number, limit: number, category?: string): URL {
    const url = new URL("https://eonet.gsfc.nasa.gov/api/v3/events");
    url.searchParams.set("status", "open");
    url.searchParams.set("days", String(days));
    url.searchParams.set("limit", String(limit));
    if (category) {
      url.searchParams.set("category", category);
    }
    return url;
  }

  private async fetchEvents(url: URL): Promise<GlobalEvent[]> {
    const response = await this.http.getJson<EonetResponse>(url.toString(), {
      timeoutMs: 8000
    });
    return (response.events ?? []).flatMap((event) => normalizeEvent(event));
  }
}

function normalizeEvent(event: EonetEvent): GlobalEvent[] {
  if (!event.id || !event.title) {
    return [];
  }

  const geometry = latestGeometry(event.geometry ?? []);
  const center = geometryCenter(geometry);
  if (!center) {
    return [];
  }

  return [
    {
      id: event.id,
      source: "NASA EONET",
      title: event.title,
      description: optionalString(event.description),
      categories: (event.categories ?? []).flatMap((category) => {
        const title = optionalString(category.title) ?? optionalString(category.id);
        return title ? [title] : [];
      }),
      sources: (event.sources ?? []).map((source): GlobalEventSource => ({
        id: optionalString(source.id),
        url: optionalString(source.url)
      })),
      latitude: center.latitude,
      longitude: center.longitude,
      geometryType: optionalString(geometry?.type),
      occurredAt: optionalString(geometry?.date),
      closedAt: optionalString(event.closed ?? undefined),
      magnitudeValue: optionalNumber(geometry?.magnitudeValue),
      magnitudeUnit: optionalString(geometry?.magnitudeUnit),
      url: optionalString(event.link)
    }
  ];
}

function latestGeometry(geometries: EonetGeometry[]): EonetGeometry | undefined {
  return [...geometries].sort((a, b) => {
    const timeA = Date.parse(a.date ?? "");
    const timeB = Date.parse(b.date ?? "");
    return (Number.isFinite(timeB) ? timeB : 0) - (Number.isFinite(timeA) ? timeA : 0);
  })[0];
}

function geometryCenter(geometry?: EonetGeometry): { latitude: number; longitude: number } | null {
  if (!geometry) {
    return null;
  }

  const coordinates = geometry.coordinates;
  if (geometry.type === "Point" && Array.isArray(coordinates) && coordinates.length >= 2) {
    const longitude = Number(coordinates[0]);
    const latitude = Number(coordinates[1]);
    return Number.isFinite(latitude) && Number.isFinite(longitude) ? { latitude, longitude } : null;
  }

  if (geometry.type === "Polygon" && Array.isArray(coordinates)) {
    const ring = coordinates[0];
    if (!Array.isArray(ring)) {
      return null;
    }

    const points = ring
      .map((point) => {
        if (!Array.isArray(point) || point.length < 2) {
          return null;
        }

        const longitude = Number(point[0]);
        const latitude = Number(point[1]);
        return Number.isFinite(latitude) && Number.isFinite(longitude) ? { latitude, longitude } : null;
      })
      .filter((point): point is { latitude: number; longitude: number } => point !== null);

    if (points.length === 0) {
      return null;
    }

    const totals = points.reduce(
      (acc, point) => ({
        latitude: acc.latitude + point.latitude,
        longitude: acc.longitude + point.longitude
      }),
      { latitude: 0, longitude: 0 }
    );

    return {
      latitude: totals.latitude / points.length,
      longitude: totals.longitude / points.length
    };
  }

  return null;
}
