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
  /** De onde o vento vem, em graus: 0 é o norte e 90, o leste. Falta nas previsões guardadas por versões antigas. */
  windFrom?: number;
  gustKmh?: number;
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
  /** Índice de qualidade do ar, de 0 a 500. */
  air?: number;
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

export type WorldEventKind = "quake" | "storm" | "volcano" | "fire" | "flood" | "drought" | "alert" | "tsunami";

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
  /** Gravidade de avisos, tsunamis, enchentes e secas. */
  level?: AlertLevel;
  starts?: string;
  ends?: string;
  risks?: string[];
  advice?: string[];
  /** Área do aviso, como as coordenadas de um MultiPolygon. */
  area?: Array<Array<Array<[number, number]>>>;
}

export interface StationPoint {
  time: number;
  longitude: number;
  latitude: number;
  altitudeKm: number;
  speedKmh: number;
}

export interface StationPass {
  starts: string;
  ends: string;
  /** Altura máxima em graus: 90 é bem em cima. */
  height: number;
  from: string;
  to: string;
}

export interface Aurora {
  time: string;
  /** 0 sem tempestade solar, 5 extrema. */
  solarStorm: number;
  /** Chance de 0 a 100. Linhas de 1 grau a partir da latitude 40 até o polo; colunas a partir de -180. */
  columns: number;
  north: number[];
  south: number[];
}

export interface SkySnapshot {
  aurora: Aurora | null;
  station: StationPoint[];
}

export interface WorldSnapshot {
  updatedAt: string | null;
  sources: Record<string, { updatedAt: string | null; ok: boolean }>;
  events: WorldEvent[];
}
