import { optionalNumber, optionalString } from "../../common/utils/records";
import { CameraKind, WorldCamera } from "./cameras.types";

export interface Tile {
  z: number;
  x: number;
  y: number;
}

/** A Windy só agrupa câmeras a partir deste zoom. */
export const MIN_ZOOM = 4;
export const MAX_ZOOM = 16;
export const MAX_TILES = 16;

/** "4/5/8,4/6/8" vira uma lista de blocos do mapa; qualquer coisa fora do formato vira nulo. */
export function parseTiles(text: string): Tile[] | null {
  const tiles = [...new Set(text.split(","))].map((part) => {
    const match = /^(\d{1,2})\/(\d{1,5})\/(\d{1,5})$/.exec(part);
    if (!match) return null;
    const [z, x, y] = match.slice(1).map(Number) as [number, number, number];
    return z >= MIN_ZOOM && z <= MAX_ZOOM && x < 2 ** z && y < 2 ** z ? { z, x, y } : null;
  });
  return tiles.length <= MAX_TILES && tiles.every((tile) => tile !== null) ? tiles : null;
}

const API = "https://api.windy.com/webcams/api/v3";
const INCLUDE = "location,player,urls,categories,images";

export function clustersUrl({ z, x, y }: Tile): string {
  const longitude = (column: number) => (column / 2 ** z) * 360 - 180;
  const latitude = (row: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * row) / 2 ** z))) * 180) / Math.PI;
  const url = new URL(`${API}/map/clusters`);
  const params = { northLat: latitude(y), southLat: latitude(y + 1), westLon: longitude(x), eastLon: longitude(x + 1), zoom: z };
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, String(Number(value.toFixed(6)))));
  url.searchParams.set("lang", "pt");
  url.searchParams.set("include", INCLUDE);
  return url.toString();
}

/** A Windy entrega no máximo 50 câmeras por pedido. */
const PAGE = 50;
const pages = (count: number, params: Record<string, string>) =>
  Array.from({ length: count }, (_, page) => ({ ...params, offset: String(page * PAGE) }));
const each = (name: string, values: string[]) => values.map((value) => ({ [name]: value, offset: "0" }));

/** O que aparece assim que se abre cada filtro, antes de aproximar o mapa. */
const TOP: Record<string, Array<Record<string, string>>> = {
  all: each("continents", ["SA", "NA", "EU", "AF", "AS", "OC", "AN"]),
  // Folga para o Brasil inteiro: eram 168 em dezembro de 2026.
  BR: pages(5, { countries: "BR" }),
  beach: pages(4, { categories: "beach" }),
  city: pages(4, { categories: "city" }),
  nature: each("categories", ["mountain", "forest", "lake", "landscape"])
};

const topUrl = (params: Record<string, string>) => {
  const query = { ...params, limit: String(PAGE), sortKey: "popularity", sortDirection: "desc", lang: "pt", include: INCLUDE };
  return `${API}/webcams?${new URLSearchParams(query)}`;
};

/** Os pedidos das câmeras mais vistas de um filtro; nulo se o filtro não existe. "sun" junta todos os filtros. */
export function topUrls(group: string): string[] | null {
  if (group === "sun") return Object.values(TOP).flat().map(topUrl);
  return Object.hasOwn(TOP, group) ? TOP[group]!.map(topUrl) : null;
}

/** Câmeras em volta de um ponto. O raio menor garante as mais próximas onde há centenas delas. */
export const nearUrls = (latitude: number, longitude: number): string[] =>
  [20, 100].map((km) => topUrl({ nearby: `${latitude.toFixed(1)},${longitude.toFixed(1)},${km}`, offset: "0" }));

const RAD = Math.PI / 180;

/**
 * O sol está perto do horizonte? Conta aproximada, com folga: quem decide a hora certa de
 * mostrar é o app, que refaz a conta a cada minuto.
 */
export function sunIsLow({ latitude, longitude }: { latitude: number; longitude: number }, at: number): boolean {
  const date = new Date(at);
  const day = (at - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86_400_000;
  const tilt = -23.44 * Math.cos(((day + 10) / 365.25) * 2 * Math.PI) * RAD;
  const turn = (((at / 3_600_000) % 24) - 12) * 15 * RAD + longitude * RAD;
  const height = Math.asin(Math.sin(latitude * RAD) * Math.sin(tilt) + Math.cos(latitude * RAD) * Math.cos(tilt) * Math.cos(turn)) / RAD;
  return Math.abs(height) < 13;
}

type Fields = Record<string, unknown>;
const fields = (value: unknown): Fields => (value && typeof value === "object" ? (value as Fields) : {});

/** Os endereços vão para um iframe ou uma imagem: só passam os da própria Windy. */
const windyUrl = (value: unknown) => {
  const text = optionalString(value);
  return text && /^https:\/\/([\w-]+\.)?windy\.com\//.test(text) ? text : undefined;
};

/** O assunto da câmera, com os nomes dos filtros do app. */
function kindOf(categories: unknown): CameraKind | undefined {
  const ids = Array.isArray(categories) ? categories.map((category) => fields(category).id) : [];
  const has = (...names: string[]) => names.some((name) => ids.includes(name));
  if (has("beach")) return "beach";
  if (has("city", "square")) return "city";
  return has("mountain", "forest", "lake", "landscape") ? "nature" : undefined;
}

/** Aceita as duas respostas da Windy: a lista pura do mapa e a lista em páginas. */
export function toCameras(response: unknown): WorldCamera[] {
  const list = Array.isArray(response) ? response : fields(response).webcams;
  if (!Array.isArray(list)) return [];
  return list.map(fields).flatMap((webcam): WorldCamera[] => {
    const location = fields(webcam.location);
    const player = fields(webcam.player);
    const live = windyUrl(player.live);
    const embed = live ?? windyUrl(player.day);
    const latitude = optionalNumber(location.latitude);
    const longitude = optionalNumber(location.longitude);
    const title = optionalString(webcam.title);
    if (webcam.status !== "active" || !embed || !title || latitude === undefined || longitude === undefined) return [];
    return [
      {
        id: `windy-${String(webcam.webcamId)}`,
        title,
        place: [...new Set([location.city, location.region, location.country].map(optionalString).filter(Boolean))].join(", "),
        country: optionalString(location.country_code),
        latitude,
        longitude,
        kind: kindOf(webcam.categories),
        live: live !== undefined,
        updatedAt: optionalString(webcam.lastUpdatedOn) ?? "",
        player: embed,
        url: windyUrl(fields(webcam.urls).detail) ?? "https://www.windy.com/webcams",
        photo: windyUrl(fields(fields(webcam.images).current).preview)
      }
    ];
  });
}
