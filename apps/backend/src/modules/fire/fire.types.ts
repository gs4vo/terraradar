import { BoundingBox } from "../../common/utils/bbox";

export interface FireDetection {
  id: string;
  latitude: number;
  longitude: number;
  satellite?: string;
  detectionTime?: string;
  confidence?: string;
  brightnessKelvin?: number;
  source: "NASA FIRMS";
}

export interface FireProvider {
  getFires(bounds: BoundingBox): Promise<FireDetection[]>;
}
