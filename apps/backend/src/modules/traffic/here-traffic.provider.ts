import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { HttpClientService } from "../../common/http/http-client.service";
import { BoundingBox } from "../../common/utils/bbox";
import { optionalNumber, optionalString } from "../../common/utils/records";
import { TrafficFlow, TrafficProvider } from "./traffic.types";

interface HerePoint {
  lat?: number;
  lng?: number;
}

interface HereShapeLink {
  points?: HerePoint[];
}

interface HereFlowItem {
  location?: {
    description?: string;
    shape?: {
      links?: HereShapeLink[];
    };
  };
  currentFlow?: {
    speed?: number;
    freeFlow?: number;
    confidence?: number;
    jamFactor?: number;
    traversability?: string;
  };
}

interface HereFlowResponse {
  sourceUpdated?: string;
  results?: HereFlowItem[];
}

@Injectable()
export class HereTrafficProvider implements TrafficProvider {
  constructor(
    private readonly config: ConfigService,
    private readonly http: HttpClientService
  ) {}

  async getTrafficFlow(bounds: BoundingBox): Promise<TrafficFlow[]> {
    const apiKey = this.config.get<string>("HERE_API_KEY");
    if (!apiKey) {
      return [];
    }

    const requestBounds = constrainBounds(bounds);
    const url = new URL("https://data.traffic.hereapi.com/v7/flow");
    url.searchParams.set(
      "in",
      `bbox:${requestBounds.west},${requestBounds.south},${requestBounds.east},${requestBounds.north}`
    );
    url.searchParams.set("locationReferencing", "shape");
    url.searchParams.set("functionalClasses", "1,2,3");
    url.searchParams.set("apiKey", apiKey);

    const response = await this.http.getJson<HereFlowResponse>(url.toString(), {
      timeoutMs: 9000
    });
    const updatedAt = optionalString(response.sourceUpdated) ?? new Date().toISOString();

    return (response.results ?? []).flatMap((item, index) => {
      const coordinates = normalizeShape(item.location?.shape?.links);
      if (coordinates.length < 2) {
        return [];
      }

      const flow = item.currentFlow;
      return [
        {
          id: `here-${index}-${coordinates[0]?.[0].toFixed(5)}-${coordinates[0]?.[1].toFixed(5)}`,
          coordinates,
          roadName: optionalString(item.location?.description),
          speedKmh: metersPerSecondToKmh(optionalNumber(flow?.speed)),
          freeFlowSpeedKmh: metersPerSecondToKmh(optionalNumber(flow?.freeFlow)),
          confidence: optionalNumber(flow?.confidence),
          jamFactor: optionalNumber(flow?.jamFactor),
          traversability: optionalString(flow?.traversability),
          updatedAt,
          source: "HERE" as const
        }
      ];
    }).slice(0, 3000);
  }
}

function normalizeShape(links?: HereShapeLink[]): Array<[number, number]> {
  const coordinates: Array<[number, number]> = [];

  for (const link of links ?? []) {
    for (const point of link.points ?? []) {
      const latitude = optionalNumber(point.lat);
      const longitude = optionalNumber(point.lng);
      if (typeof latitude !== "number" || typeof longitude !== "number") {
        continue;
      }

      const previous = coordinates.at(-1);
      if (!previous || previous[0] !== longitude || previous[1] !== latitude) {
        coordinates.push([longitude, latitude]);
      }
    }
  }

  return coordinates;
}

function metersPerSecondToKmh(value?: number): number | undefined {
  return typeof value === "number" ? Number((value * 3.6).toFixed(1)) : undefined;
}

function constrainBounds(bounds: BoundingBox): BoundingBox {
  const maxSpan = 0.99;
  const latitudeSpan = Math.min(bounds.north - bounds.south, maxSpan);
  const longitudeSpan = Math.min(bounds.east - bounds.west, maxSpan);
  const latitudeCenter = (bounds.north + bounds.south) / 2;
  const longitudeCenter = (bounds.east + bounds.west) / 2;

  return {
    south: Math.max(-90, latitudeCenter - latitudeSpan / 2),
    north: Math.min(90, latitudeCenter + latitudeSpan / 2),
    west: Math.max(-180, longitudeCenter - longitudeSpan / 2),
    east: Math.min(180, longitudeCenter + longitudeSpan / 2)
  };
}
