export type WorldEventKind = "quake" | "storm" | "volcano" | "fire";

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
}

export type WorldSourceId = "quakes" | "storms" | "land";

export interface WorldSnapshot {
  updatedAt: string | null;
  sources: Record<WorldSourceId, { updatedAt: string | null; ok: boolean }>;
  events: WorldEvent[];
}
