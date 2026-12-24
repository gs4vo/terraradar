import { optionalNumber, optionalString } from "../../common/utils/records";
import { WorldCamera } from "./cameras.types";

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

export function clustersUrl({ z, x, y }: Tile): string {
  const longitude = (column: number) => (column / 2 ** z) * 360 - 180;
  const latitude = (row: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * row) / 2 ** z))) * 180) / Math.PI;
  const url = new URL("https://api.windy.com/webcams/api/v3/map/clusters");
  const params = { northLat: latitude(y), southLat: latitude(y + 1), westLon: longitude(x), eastLon: longitude(x + 1), zoom: z };
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, String(Number(value.toFixed(6)))));
  url.searchParams.set("lang", "pt");
  url.searchParams.set("include", "location,player,urls");
  return url.toString();
}

type Fields = Record<string, unknown>;
const fields = (value: unknown): Fields => (value && typeof value === "object" ? (value as Fields) : {});

/** Os endereços vão para um iframe: só passam os da própria Windy. */
const windyUrl = (value: unknown) => {
  const text = optionalString(value);
  return text && /^https:\/\/([\w-]+\.)?windy\.com\//.test(text) ? text : undefined;
};

export function toCameras(response: unknown): WorldCamera[] {
  if (!Array.isArray(response)) return [];
  return response.map(fields).flatMap((webcam): WorldCamera[] => {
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
        live: live !== undefined,
        updatedAt: optionalString(webcam.lastUpdatedOn) ?? "",
        player: embed,
        url: windyUrl(fields(webcam.urls).detail) ?? "https://www.windy.com/webcams"
      }
    ];
  });
}
