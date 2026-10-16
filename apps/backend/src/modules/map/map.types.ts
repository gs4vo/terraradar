import { AirQualityReading } from "../air-quality/air-quality.types";
import { CountryInfo } from "../country/country.types";
import { ReverseGeocodeResult } from "../search/search.types";
import { WeatherConditions } from "../weather/weather.types";

export interface MapContext {
  latitude: number;
  longitude: number;
  fetchedAt: string;
  place?: ReverseGeocodeResult | null;
  country?: CountryInfo;
  weather?: WeatherConditions;
  airQuality?: AirQualityReading;
  nearby?: {
    recentEarthquakes: number;
    aircraft?: number;
    activeFires?: number;
  };
  unavailable: string[];
}
