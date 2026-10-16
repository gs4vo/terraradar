import { BoundingBox } from "../../common/utils/bbox";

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

export interface EventsQuery {
  bbox: BoundingBox;
  days: number;
  limit: number;
  category?: string;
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

export interface EventsProvider {
  getEvents(query: EventsQuery): Promise<GlobalEvent[]>;
  getOpenEvents(days: number, limit: number): Promise<GlobalEvent[]>;
}

export const EVENTS_PROVIDER = Symbol("EVENTS_PROVIDER");
