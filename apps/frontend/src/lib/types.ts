export interface City {
  id: string;
  name: string;
  region?: string;
  country?: string;
  countryCode?: string;
  latitude: number;
  longitude: number;
  population?: number;
  /** Veio da localização do aparelho. */
  here?: boolean;
}

export interface HourForecast {
  time: string;
  temperature: number;
  feelsLike: number;
  humidity: number;
  rainChance: number;
  rainMm: number;
  code: number;
  isDay: boolean;
  cloudCover: number;
  windKmh: number;
  uv: number;
}

export interface DayForecast {
  date: string;
  code: number;
  max: number;
  min: number;
  rainChance: number;
  rainMm: number;
  uvMax: number;
  sunrise?: string;
  sunset?: string;
}

export interface CurrentWeather {
  time: string;
  temperature: number;
  feelsLike: number;
  humidity: number;
  windKmh: number;
  code: number;
  isDay: boolean;
}

export interface Forecast {
  source: string;
  fetchedAt: string;
  timezone: string;
  utcOffsetSeconds: number;
  elevation: number;
  coastal: boolean;
  now: CurrentWeather;
  hours: HourForecast[];
  days: DayForecast[];
}

/** 1 perigo potencial (amarelo), 2 perigo (laranja), 3 grande perigo (vermelho). */
export type AlertLevel = 1 | 2 | 3;

export interface WeatherAlert {
  id: string;
  title: string;
  level: AlertLevel;
  starts: string;
  ends: string;
  risks: string[];
  advice: string[];
}

export interface AlertsResponse {
  updatedAt: string | null;
  alerts: WeatherAlert[];
}

export type WorldEventKind = "quake" | "storm" | "volcano" | "fire";

export interface WorldEvent {
  id: string;
  kind: WorldEventKind;
  title: string;
  place?: string;
  time: string;
  latitude: number;
  longitude: number;
  url: string;
  magnitude?: number;
  depthKm?: number;
  windKmh?: number;
  peakWindKmh?: number;
  ended?: boolean;
  track?: Array<[number, number]>;
  hectares?: number;
}

export interface WorldSnapshot {
  updatedAt: string | null;
  sources: Record<string, { updatedAt: string | null; ok: boolean }>;
  events: WorldEvent[];
}
