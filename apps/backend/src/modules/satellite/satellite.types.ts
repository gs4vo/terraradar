export interface SatellitePosition {
  id: string;
  name: string;
  noradId?: string;
  latitude: number;
  longitude: number;
  altitudeKm?: number;
  velocityKmh?: number;
  updatedAt: string;
  source: "CelesTrak";
}

export interface SatelliteProvider {
  getPositions(category: string): Promise<SatellitePosition[]>;
}
