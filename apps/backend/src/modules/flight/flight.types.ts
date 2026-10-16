import { BoundingBox } from "../../common/utils/bbox";

export interface Aircraft {
  id: string;
  callsign?: string;
  icao24: string;
  country?: string;
  latitude: number;
  longitude: number;
  altitudeMeters?: number;
  groundSpeedMetersPerSecond?: number;
  headingDegrees?: number;
  verticalRateMetersPerSecond?: number;
  updatedAt?: string;
  source: "OpenSky Network";
}

export interface FlightProvider {
  getAircraft(bounds: BoundingBox): Promise<Aircraft[]>;
}
