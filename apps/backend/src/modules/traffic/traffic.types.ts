import { BoundingBox } from "../../common/utils/bbox";

export interface TrafficFlow {
  id: string;
  coordinates: Array<[number, number]>;
  speedKmh?: number;
  freeFlowSpeedKmh?: number;
  confidence?: number;
  jamFactor?: number;
  roadName?: string;
  traversability?: string;
  updatedAt?: string;
  source: "TomTom" | "HERE";
}

export interface TrafficIncident {
  id: string;
  latitude: number;
  longitude: number;
  description?: string;
  severity?: string;
  source: "TomTom" | "HERE";
}

export interface TrafficProvider {
  getTrafficFlow(bounds: BoundingBox): Promise<TrafficFlow[]>;
}
