import { Injectable } from "@nestjs/common";
import { HttpClientService } from "../../common/http/http-client.service";
import { optionalNumber, optionalString } from "../../common/utils/records";
import { EarthquakeEvent, EarthquakeProvider, EarthquakeQuery } from "./earthquake.types";

interface UsgsGeometry {
  type: string;
  coordinates?: [number, number, number?];
}

interface UsgsProperties {
  mag?: number | null;
  place?: string | null;
  time?: number | null;
  updated?: number | null;
  url?: string | null;
}

interface UsgsFeature {
  id?: string;
  properties?: UsgsProperties;
  geometry?: UsgsGeometry;
}

interface UsgsResponse {
  features?: UsgsFeature[];
}

@Injectable()
export class UsgsProvider implements EarthquakeProvider {
  constructor(private readonly http: HttpClientService) {}

  async getEarthquakes(query: EarthquakeQuery): Promise<EarthquakeEvent[]> {
    const url = new URL("https://earthquake.usgs.gov/fdsnws/event/1/query");
    url.searchParams.set("format", "geojson");
    url.searchParams.set("orderby", "time");
    url.searchParams.set("limit", "1000");
    url.searchParams.set("starttime", startTimeForPeriod(query.period));
    url.searchParams.set("minlatitude", query.bbox.south.toFixed(4));
    url.searchParams.set("maxlatitude", query.bbox.north.toFixed(4));
    url.searchParams.set("minlongitude", query.bbox.west.toFixed(4));
    url.searchParams.set("maxlongitude", query.bbox.east.toFixed(4));

    if (query.magnitude !== "all") {
      url.searchParams.set("minmagnitude", query.magnitude);
    }

    const response = await this.http.getJson<UsgsResponse>(url.toString(), {
      timeoutMs: 8000
    });

    return (response.features ?? []).flatMap((feature) => normalizeFeature(feature));
  }
}

function normalizeFeature(feature: UsgsFeature): EarthquakeEvent[] {
  const coordinates = feature.geometry?.coordinates;
  if (!feature.id || !coordinates || coordinates.length < 2) {
    return [];
  }

  const [longitude, latitude, depthKm] = coordinates;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return [];
  }

  const properties = feature.properties ?? {};
  return [
    {
      id: feature.id,
      source: "USGS",
      magnitude: optionalNumber(properties.mag),
      place: optionalString(properties.place),
      depthKm: optionalNumber(depthKm),
      time: timestampToIso(properties.time),
      updatedAt: timestampToIso(properties.updated),
      longitude,
      latitude,
      url: optionalString(properties.url)
    }
  ];
}

function timestampToIso(value?: number | null): string | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return undefined;
  }

  return new Date(value).toISOString();
}

function startTimeForPeriod(period: EarthquakeQuery["period"]): string {
  const now = Date.now();
  const offsets: Record<EarthquakeQuery["period"], number> = {
    hour: 60 * 60 * 1000,
    "24h": 24 * 60 * 60 * 1000,
    "7d": 7 * 24 * 60 * 60 * 1000,
    "30d": 30 * 24 * 60 * 60 * 1000
  };

  return new Date(now - offsets[period]).toISOString();
}
