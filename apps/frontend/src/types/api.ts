export interface BoundingBox {
  south: number;
  north: number;
  west: number;
  east: number;
}

export interface Coordinates {
  lat: number;
  lon: number;
}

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

export interface WeatherForecastDay {
  date: string;
  minTemperatureC?: number;
  maxTemperatureC?: number;
  precipitationProbabilityPercent?: number;
  weatherCode?: number;
  summary?: string;
}

export interface WeatherConditions {
  source: "Open-Meteo";
  fetchedAt: string;
  latitude: number;
  longitude: number;
  timezone?: string;
  current: {
    observedAt?: string;
    temperatureC?: number;
    feelsLikeC?: number;
    humidityPercent?: number;
    precipitationMm?: number;
    rainMm?: number;
    windKmh?: number;
    windDirectionDegrees?: number;
    pressureHpa?: number;
    weatherCode?: number;
    summary?: string;
  };
  forecast: WeatherForecastDay[];
}

export interface AirQualityParameterValue {
  parameter: "pm25" | "pm10" | "co" | "no2" | "so2" | "o3" | string;
  label: string;
  value: number;
  unit?: string;
  observedAt?: string;
}

export interface AirQualityReading {
  source: "OpenAQ" | "Open-Meteo Air Quality";
  fetchedAt: string;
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
  observedAt?: string;
  parameterValues: AirQualityParameterValue[];
}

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
  source: "HERE" | "TomTom";
}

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

export interface GlobalEventSource {
  id?: string;
  url?: string;
}

export interface GlobalEvent {
  id: string;
  source: "NASA EONET";
  title: string;
  description?: string;
  categories: string[];
  sources: GlobalEventSource[];
  latitude: number;
  longitude: number;
  geometryType?: string;
  occurredAt?: string;
  closedAt?: string;
  magnitudeValue?: number;
  magnitudeUnit?: string;
  url?: string;
}

export interface NowEvent {
  id: string;
  layer: "earthquakes" | "globalEvents";
  title: string;
  subtitle?: string;
  source: string;
  occurredAt?: string;
  latitude: number;
  longitude: number;
  severity?: string;
}

export interface CountryInfo {
  source: "REST Countries";
  code: string;
  code3?: string;
  name: string;
  officialName?: string;
  flag?: string;
  capital?: string;
  population?: number;
  areaKm2?: number;
  currencies: string[];
  languages: string[];
  region?: string;
  subregion?: string;
  latitude?: number;
  longitude?: number;
}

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

export interface ProviderStatus {
  available: boolean;
  configured: boolean;
  message: string;
  requiredEnv?: string[];
}

export interface ApiErrorPayload {
  statusCode: number;
  message: string | string[];
  error?: string;
  timestamp?: string;
}
