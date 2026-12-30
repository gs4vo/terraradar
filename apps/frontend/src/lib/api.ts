import { Camera } from "./cameras";
import { LightningResponse } from "./lightning";
import { Buoy, Curiosity, GroundStation, GroundTrace, Person, RainReport, Song, SpaceRocks } from "./planet";
import { NewsSnapshot } from "./news";
import { RadioStation } from "./radios";
import { WorldHistory } from "./history";
import { DisasterShape } from "./shapes";
import { Place } from "./sphere";
import { AntennaSite, Crew, EarthPhoto, Launch, Orbits } from "./space";
import { AlertsResponse, City, Forecast, SkySnapshot, StationPass, WorldSnapshot } from "./types";
import { Beach } from "./sea";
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
  launches: string[];
}

async function send(path: string, method: "PUT" | "POST", body: unknown): Promise<Response> {
  const response = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`A API respondeu ${response.status}`);
  return response;
}
const post = async (path: string, method: "PUT" | "POST", body: unknown): Promise<void> => void (await send(path, method, body));
const ask = async <T>(path: string, method: "PUT" | "POST", body: unknown) => (await (await send(path, method, body)).json()) as T;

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

/** A água das praias mais conhecidas. */
export const fetchBeaches = (signal?: AbortSignal) => get<Beach[]>("/world/beaches", {}, signal);

export const fetchHistory = (signal?: AbortSignal) => get<WorldHistory>("/world/history", {}, signal);

export const fetchBuoys = (signal?: AbortSignal) => get<Buoy[]>("/planet/buoys", {}, signal);

export const fetchSpace = (signal?: AbortSignal) => get<SpaceRocks>("/planet/space", {}, signal);

export const fetchLaunches = (signal?: AbortSignal) => get<Launch[]>("/space/launches", {}, signal);

export const fetchCrews = (signal?: AbortSignal) => get<Crew[]>("/space/crews", {}, signal);

export const fetchOrbits = (signal?: AbortSignal) => get<Orbits>("/space/orbits", {}, signal);

export const fetchEarth = (signal?: AbortSignal) => get<EarthPhoto[]>("/space/earth", {}, signal);

export const fetchAntennas = (signal?: AbortSignal) => get<AntennaSite[]>("/space/antennas", {}, signal);

export const fetchCuriosity = (country: string, signal?: AbortSignal) => get<Curiosity>("/planet/curiosity", { country }, signal);

export const fetchSongs = (signal?: AbortSignal) => get<Song[]>("/radios/playing", {}, signal);

export const fetchGround = (signal?: AbortSignal) => get<{ now: number; stations: GroundStation[] }>("/ground", {}, signal);

export const fetchTrace = (station: string, since: number, signal?: AbortSignal) => get<GroundTrace>("/ground/trace", { station, since }, signal);

export const fetchNews = (signal?: AbortSignal) => get<NewsSnapshot>("/news", {}, signal);

export const fetchPeople = (signal?: AbortSignal) => get<{ people: Person[] }>("/people", {}, signal);

/** Cerca de 50 km: o bastante para um ponto no globo. */
const roughly = ({ latitude, longitude }: Place) => ({ latitude: Math.round(latitude * 2) / 2, longitude: Math.round(longitude * 2) / 2 });

export const arrive = (token: string, city: Place) => ask<{ you: string; people: Person[]; waves: Person[] }>("/people", "PUT", { token, ...roughly(city) });

export const leavePeople = (token: string) => post("/people/off", "POST", { token });

export const waveTo = (token: string, to: string) => ask<{ sent: boolean }>("/people/wave", "POST", { token, to });

export const fetchRainReports = (signal?: AbortSignal) => get<RainReport[]>("/people/rain", {}, signal);

export const fetchRainNear = (city: Place, signal?: AbortSignal) =>
  get<{ yes: number; no: number }>("/people/rain/near", { lat: Number(city.latitude.toFixed(1)), lon: Number(city.longitude.toFixed(1)) }, signal);

export const tellRain = (token: string, city: Place, raining: boolean) =>
  ask<{ yes: number; no: number }>("/people/rain", "PUT", { token, latitude: Number(city.latitude.toFixed(1)), longitude: Number(city.longitude.toFixed(1)), raining });
