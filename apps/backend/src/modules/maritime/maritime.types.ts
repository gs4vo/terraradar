import { BoundingBox } from "../../common/utils/bbox";

export interface Vessel {
  id: string;
  mmsi: string;
  name?: string;
  type?: string;
  latitude: number;
  longitude: number;
  speedKnots?: number;
  headingDegrees?: number;
  courseDegrees?: number;
  destination?: string;
  updatedAt?: string;
  source: "AISStream";
}

export interface MaritimeProvider {
  getVessels(bounds: BoundingBox): Promise<Vessel[]>;
}
