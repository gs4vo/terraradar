import { BoundingBox } from "../../common/utils/bbox";

export interface PlaceSearchResult {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
  bbox?: BoundingBox;
  category?: string;
  type?: string;
  countryCode?: string;
  importance?: number;
  source: "Nominatim";
}

export interface ReverseGeocodeResult {
  source: "Nominatim";
  latitude: number;
  longitude: number;
  displayName?: string;
  name?: string;
  road?: string;
  neighbourhood?: string;
  city?: string;
  state?: string;
  country?: string;
  countryCode?: string;
}

export interface GeocodingProvider {
  search(query: string): Promise<PlaceSearchResult[]>;
  reverse(lat: number, lon: number): Promise<ReverseGeocodeResult | null>;
}

export const GEOCODING_PROVIDER = Symbol("GEOCODING_PROVIDER");
