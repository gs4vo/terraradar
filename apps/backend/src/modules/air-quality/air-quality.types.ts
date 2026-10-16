export interface AirQualityReading {
  latitude: number;
  longitude: number;
  locationId?: number;
  locationName?: string;
  locality?: string;
  countryCode?: string;
  aqi?: number;
  category?: string;
  pm25?: number;
  pm10?: number;
  carbonMonoxide?: number;
  nitrogenDioxide?: number;
  sulfurDioxide?: number;
  ozone?: number;
  parameterValues: AirQualityParameterValue[];
  source: "Open-Meteo Air Quality" | "OpenAQ";
  observedAt?: string;
  fetchedAt: string;
}

export interface AirQualityParameterValue {
  parameter: "pm25" | "pm10" | "co" | "no2" | "so2" | "o3" | string;
  label: string;
  value: number;
  unit?: string;
  observedAt?: string;
}

export interface AirQualityProvider {
  getAirQuality(lat: number, lon: number): Promise<AirQualityReading>;
}

export const AIR_QUALITY_PROVIDER = Symbol("AIR_QUALITY_PROVIDER");
