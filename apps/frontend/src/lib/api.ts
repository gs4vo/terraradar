import { Camera } from "./cameras";
import { LightningResponse } from "./lightning";
import { RadioStation } from "./radios";
import { WorldHistory } from "./history";
import { DisasterShape } from "./shapes";
import { Place } from "./sphere";
import { AlertsResponse, City, Forecast, SkySnapshot, StationPass, WorldSnapshot } from "./types";
import { WindField } from "./wind";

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

export const fetchPasses = (city: Pick<City, "latitude" | "longitude">, signal?: AbortSignal) =>
  get<StationPass[]>("/world/passes", { lat: roundCoordinate(city.latitude), lon: roundCoordinate(city.longitude) }, signal);

export const fetchPushKey = () => get<{ publicKey: string }>("/notifications/key");

export interface PushSubscriptionBody {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  city: Pick<City, "name" | "latitude" | "longitude">;
  rain: boolean;
  alerts: boolean;
  waves: boolean;
}

async function post(path: string, method: "PUT" | "POST", body: unknown): Promise<void> {
  const response = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`A API respondeu ${response.status}`);
}

export const saveSubscription = ({ city, ...body }: PushSubscriptionBody) =>
  post("/notifications", "PUT", {
    ...body,
    city: { ...city, latitude: roundCoordinate(city.latitude), longitude: roundCoordinate(city.longitude) }
  });

export const removeSubscription = (endpoint: string) => post("/notifications/off", "POST", { endpoint });

export const fetchSatelliteFrames = (signal?: AbortSignal) => get<Array<{ time: number; tiles: string }>>("/world/satellite", {}, signal);

/** Câmeras do mundo inteiro na área do mapa, em blocos z/x/y. Sem a chave da Windy no servidor, vem vazio. */
export const fetchCameras = async (tiles: string, signal?: AbortSignal): Promise<Camera[]> => {
  const { cameras } = await get<{ cameras: Array<Omit<Camera, "credit">> }>("/cameras", { tiles }, signal);
  return cameras.map((camera) => ({ ...camera, credit: "Windy" }));
};

export const fetchCamerasNear = async ({ latitude, longitude }: Place, signal?: AbortSignal): Promise<Camera[]> => {
  const { cameras } = await get<{ cameras: Array<Omit<Camera, "credit">> }>("/cameras/near", { lat: roundCoordinate(latitude), lon: roundCoordinate(longitude) }, signal);
  return cameras.map((camera) => ({ ...camera, credit: "Windy" }));
};

/** As mais vistas de um filtro, para o globo já abrir cheio. */
export const fetchTopCameras = async (group: string, signal?: AbortSignal): Promise<Camera[]> => {
  const { cameras } = await get<{ cameras: Array<Omit<Camera, "credit">> }>("/cameras/top", { group }, signal);
  return cameras.map((camera) => ({ ...camera, credit: "Windy" }));
};

export const fetchLightning = (since: number, signal?: AbortSignal) => get<LightningResponse>("/lightning", { since }, signal);

export const fetchRadios = (signal?: AbortSignal) => get<RadioStation[]>("/radios", {}, signal);

export const fetchShapes = (signal?: AbortSignal) => get<DisasterShape[]>("/world/shapes", {}, signal);

export const fetchWind = (signal?: AbortSignal) => get<WindField>("/world/wind", {}, signal);

export const fetchHistory = (signal?: AbortSignal) => get<WorldHistory>("/world/history", {}, signal);
