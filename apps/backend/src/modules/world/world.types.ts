import { AlertLevel, Ring } from "../alerts/alerts.types";

export type WorldEventKind = "quake" | "storm" | "volcano" | "fire" | "flood" | "drought" | "alert" | "tsunami";

export interface WorldEvent {
  id: string;
  kind: WorldEventKind;
  title: string;
  place?: string;
  /** Início ou última medição, em ISO 8601 UTC. */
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
  /** Gravidade, de 1 (menor) a 3 (maior): avisos do INMET, tsunamis, enchentes e secas. */
  level?: AlertLevel;
  starts?: string;
  ends?: string;
  risks?: string[];
  advice?: string[];
  /** Área do aviso, no formato MultiPolygon do GeoJSON. */
  area?: Ring[][];
}

export type WorldSourceId = "quakes" | "storms" | "land" | "disasters" | "tsunamis";

export interface WorldSnapshot {
  updatedAt: string | null;
  sources: Record<WorldSourceId | "alerts", { updatedAt: string | null; ok: boolean }>;
  events: WorldEvent[];
}

/** Um ponto da rota da Estação Espacial. A lista vem de 4 em 4 minutos. */
export interface StationPoint {
  time: number;
  longitude: number;
  latitude: number;
  altitudeKm: number;
  speedKmh: number;
}

/** Uma passagem da Estação Espacial visível a olho nu. */
export interface StationPass {
  starts: string;
  ends: string;
  /** Altura máxima no céu, em graus: 0 é o horizonte e 90 é bem em cima. */
  height: number;
  from: string;
  to: string;
}

/** Uma foto das nuvens, em blocos {z}/{y}/{x} de mapa. */
export interface SatelliteFrame {
  time: number;
  tiles: string;
}

export interface SkySnapshot {
  aurora: Aurora | null;
  station: StationPoint[];
}

export interface Aurora {
  time: string;
  /** Escala G da NOAA: 0 sem tempestade solar, 5 extrema. */
  solarStorm: number;
  /** Chance de aurora (0 a 100). Linhas de 1 grau a partir da latitude 40 em direção ao polo; colunas a partir de -180. */
  columns: number;
  north: number[];
  south: number[];
}

/** Vento a 10 m do chão em uma grade do mundo, em km/h. Linhas do norte para o sul; colunas de 0 para leste. */
export interface WindField {
  time: number;
  step: number;
  columns: number;
  rows: number;
  east: number[];
  north: number[];
}

/** A água de uma praia conhecida, agora. */
export interface Beach {
  name: string;
  place: string;
  latitude: number;
  longitude: number;
  celsius: number;
  waveMeters?: number;
}

/** Um ciclone com a hora de cada ponto da rota, para rever o caminho. */
export type PastEvent = WorldEvent & { times?: number[] };

export interface WorldHistory {
  from: number;
  to: number;
  events: PastEvent[];
}
