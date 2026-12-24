import { AlertsResponse, City, Forecast, SkySnapshot, WorldSnapshot } from "./types";

const BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "/api";

async function get<T>(path: string, params: Record<string, string | number> = {}, signal?: AbortSignal): Promise<T> {
  const query = new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)]));
  const response = await fetch(`${BASE}${path}${query.size > 0 ? `?${query}` : ""}`, { signal });
  if (!response.ok) {
    throw new Error(`A API respondeu ${response.status}`);
  }
  return (await response.json()) as T;
}

/** Cerca de 1 km: suficiente para a previsão, sem revelar o endereço de ninguém. */
export const roundCoordinate = (value: number) => Number(value.toFixed(2));

export const fetchForecast = (city: Pick<City, "latitude" | "longitude">, signal?: AbortSignal) =>
  get<Forecast>("/forecast", { lat: roundCoordinate(city.latitude), lon: roundCoordinate(city.longitude) }, signal);

export const fetchAlerts = (city: Pick<City, "latitude" | "longitude">, signal?: AbortSignal) =>
  get<AlertsResponse>("/alerts", { lat: roundCoordinate(city.latitude), lon: roundCoordinate(city.longitude) }, signal);

export const searchCities = (query: string, signal?: AbortSignal) => get<City[]>("/cities/search", { q: query }, signal);

export const cityAt = (latitude: number, longitude: number) =>
  get<City>("/cities/reverse", { lat: roundCoordinate(latitude), lon: roundCoordinate(longitude) });

export const fetchWorld = (signal?: AbortSignal) => get<WorldSnapshot>("/world", {}, signal);

export const fetchSky = (signal?: AbortSignal) => get<SkySnapshot>("/world/sky", {}, signal);
