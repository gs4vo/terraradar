import { BoundingBox } from "../../common/utils/bbox";

export type EarthquakeMagnitudeFilter = "all" | "2" | "4" | "5" | "6";
export type EarthquakePeriod = "hour" | "24h" | "7d" | "30d";

export interface EarthquakeEvent {
  id: string;
  source: "USGS";
  magnitude?: number;
  place?: string;
  depthKm?: number;
  time?: string;
  updatedAt?: string;
  longitude: number;
  latitude: number;
  url?: string;
}

export interface EarthquakeQuery {
  bbox: BoundingBox;
  magnitude: EarthquakeMagnitudeFilter;
  period: EarthquakePeriod;
}

export interface EarthquakeProvider {
  getEarthquakes(query: EarthquakeQuery): Promise<EarthquakeEvent[]>;
}

export const EARTHQUAKE_PROVIDER = Symbol("EARTHQUAKE_PROVIDER");
