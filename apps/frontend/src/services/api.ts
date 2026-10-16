import {
  ApiErrorPayload,
  Aircraft,
  AirQualityReading,
  BoundingBox,
  EarthquakeEvent,
  FireDetection,
  GlobalEvent,
  MapContext,
  NowEvent,
  PlaceSearchResult,
  ProviderStatus,
  SatellitePosition,
  TrafficFlow,
  Vessel,
  WeatherConditions
} from "../types/api";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3001/api";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly payload?: ApiErrorPayload
  ) {
    super(message);
  }
}

export async function apiGet<T>(
  path: string,
  params: Record<string, string | number | boolean | undefined> = {},
  signal?: AbortSignal
): Promise<T> {
  const url = new URL(`${API_BASE_URL}${path}`);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined) {
      url.searchParams.set(key, String(value));
    }
  });

  const response = await fetch(url, {
    signal,
    headers: {
      Accept: "application/json"
    }
  });

  if (!response.ok) {
    const payload = await readErrorPayload(response);
    const message = Array.isArray(payload?.message)
      ? payload.message.join(", ")
      : payload?.message ?? `A requisição falhou com o código ${response.status}`;
    throw new ApiError(message, response.status, payload);
  }

  return (await response.json()) as T;
}

export function getWeather(lat: number, lon: number, signal?: AbortSignal) {
  return apiGet<WeatherConditions>("/weather", { lat, lon }, signal);
}

export function getAirQuality(lat: number, lon: number, signal?: AbortSignal) {
  return apiGet<AirQualityReading>("/air-quality", { lat, lon }, signal);
}

export function searchPlaces(query: string, signal?: AbortSignal) {
  return apiGet<PlaceSearchResult[]>("/search", { q: query }, signal);
}

export function getEarthquakes(
  bbox: BoundingBox,
  magnitude: string,
  period: string,
  signal?: AbortSignal
) {
  return apiGet<EarthquakeEvent[]>(
    "/earthquakes",
    {
      ...bbox,
      magnitude,
      period
    },
    signal
  );
}

export function getEvents(bbox: BoundingBox, signal?: AbortSignal) {
  return apiGet<GlobalEvent[]>(
    "/events",
    {
      ...bbox,
      days: 30,
      limit: 250
    },
    signal
  );
}

export function getNowEvents(signal?: AbortSignal) {
  return apiGet<NowEvent[]>("/events/now", {}, signal);
}

export function getFlights(bbox: BoundingBox, signal?: AbortSignal) {
  return apiGet<Aircraft[]>("/flights", { ...bbox }, signal);
}

export function getTraffic(bbox: BoundingBox, signal?: AbortSignal) {
  return apiGet<TrafficFlow[] | ProviderStatus>("/traffic", { ...bbox }, signal);
}

export function getMaritime(bbox: BoundingBox, signal?: AbortSignal) {
  return apiGet<Vessel[] | ProviderStatus>("/maritime", { ...bbox }, signal);
}

export function getFires(bbox: BoundingBox, signal?: AbortSignal) {
  return apiGet<FireDetection[] | ProviderStatus>("/fires", { ...bbox }, signal);
}

export function getVolcanoes(bbox: BoundingBox, signal?: AbortSignal) {
  return apiGet<GlobalEvent[]>(
    "/volcanoes",
    {
      ...bbox,
      days: 60,
      limit: 250
    },
    signal
  );
}

export function getFloods(bbox: BoundingBox, signal?: AbortSignal) {
  return apiGet<GlobalEvent[]>(
    "/floods",
    {
      ...bbox,
      days: 30,
      limit: 250
    },
    signal
  );
}

export function getSatellites(category: string, signal?: AbortSignal) {
  return apiGet<SatellitePosition[]>("/satellites", { category }, signal);
}

export function getMapContext(
  lat: number,
  lon: number,
  includeWeather: boolean,
  includeCountry: boolean,
  includeAirQuality: boolean,
  signal?: AbortSignal
) {
  return apiGet<MapContext>(
    "/map/context",
    {
      lat,
      lon,
      includeWeather,
      includeCountry,
      includeAirQuality,
      includeNearby: true
    },
    signal
  );
}

export function getProviderStatus(path: string, bbox: BoundingBox, signal?: AbortSignal) {
  return apiGet<ProviderStatus>(path, { ...bbox }, signal);
}

async function readErrorPayload(response: Response): Promise<ApiErrorPayload | undefined> {
  try {
    return (await response.json()) as ApiErrorPayload;
  } catch {
    return undefined;
  }
}
