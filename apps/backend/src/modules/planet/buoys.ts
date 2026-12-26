import { isRecord, optionalNumber, optionalString } from "../../common/utils/records";

export interface Buoy {
  id: string;
  title: string;
  place: string;
  latitude: number;
  longitude: number;
  /** Seis fotos lado a lado, uma para cada direção em volta da boia. */
  image: string;
  takenAt: string;
  waveMeters?: number;
  waterCelsius?: number;
  airCelsius?: number;
  windKmh?: number;
}

export const CAMERAS_URL = "https://www.ndbc.noaa.gov/buoycams.php";
export const READINGS_URL = "https://www.ndbc.noaa.gov/data/latest_obs/latest_obs.txt";
const IMAGES = "https://www.ndbc.noaa.gov/images/buoycam/";
/** Uma foto velha não é "agora". */
const TOO_OLD = 12 * 3_600_000;

const REGIONS: Record<string, string> = {
  AK: "Alasca, Estados Unidos",
  CA: "Califórnia, Estados Unidos",
  FL: "Flórida, Estados Unidos",
  HI: "Havaí, Estados Unidos",
  LA: "Luisiana, Estados Unidos",
  MA: "Massachusetts, Estados Unidos",
  ME: "Maine, Estados Unidos",
  MX: "México",
  NC: "Carolina do Norte, Estados Unidos",
  NY: "Nova York, Estados Unidos",
  OR: "Oregon, Estados Unidos",
  PR: "Porto Rico",
  SC: "Carolina do Sul, Estados Unidos",
  TX: "Texas, Estados Unidos",
  VA: "Virgínia, Estados Unidos",
  WA: "Washington, Estados Unidos"
};
const NAMES: Record<string, string> = { Bermuda: "Bermudas", Martinique: "Martinica", "Columbia River Mouth": "foz do rio Columbia", "Southwest Pass": "foz do Mississippi", "San Salvador Is": "ilha San Salvador", "Kodiak Is.": "ilha Kodiak", "Kauai Is.": "ilha Kauai", "Kauai Island": "ilha Kauai", "Santa Rosa Island": "ilha Santa Rosa", "San Francisco": "São Francisco" };

const titleCase = (text: string) => text.toLowerCase().replace(/(^|\s)\S/g, (letter) => letter.toUpperCase());

/** "EDISTO - 41 NM Southeast of Charleston, SC" vira "Mar a 76 km de Charleston", na Carolina do Sul. */
export function buoyName(name: string): { title: string; place: string } {
  const clean = name.replace(/\s+/g, " ").trim();
  const away = /(\d+) ?nm (?:[a-z]+ of |[NSEW]{1,3} )(.+)$/i.exec(clean);
  const [spot = clean, ...rest] = (away?.[2] ?? clean).replace(/ (HI)$/, ", $1").split(/ ?, ?/);
  const region = rest.at(-1)?.trim() ?? "";
  const place = REGIONS[region] ?? region;
  if (!away) return { title: spot === spot.toUpperCase() ? titleCase(spot) : spot, place };
  const km = Number(away[1]) * 1.852;
  const near = NAMES[spot.trim()] ?? spot.trim();
  return { title: `Mar a ${km < 100 ? Math.round(km) : Math.round(km / 10) * 10} km de ${near}`, place };
}

type Reading = Pick<Buoy, "waveMeters" | "waterCelsius" | "airCelsius" | "windKmh">;

/** A tabela de medições: colunas separadas por espaço, com MM onde não há medida. */
export function readings(table: string): Map<string, Reading> {
  const [header = "", ...lines] = table.split("\n");
  const columns = header.replace("#", "").trim().split(/\s+/);
  const found = new Map<string, Reading>();
  for (const line of lines) {
    if (!line || line.startsWith("#")) continue;
    const cells = line.trim().split(/\s+/);
    const value = (column: string) => {
      const cell = cells[columns.indexOf(column)];
      return cell === undefined || cell === "MM" || !Number.isFinite(Number(cell)) ? undefined : Number(cell);
    };
    const wind = value("WSPD");
    found.set(cells[0]!, { waveMeters: value("WVHT"), waterCelsius: value("WTMP"), airCelsius: value("ATMP"), windKmh: wind === undefined ? undefined : Math.round(wind * 3.6) });
  }
  return found;
}

export function toBuoys(cameras: unknown, table: string, now: number): Buoy[] {
  if (!Array.isArray(cameras)) return [];
  const measured = readings(table);
  return cameras.filter(isRecord).flatMap((camera): Buoy[] => {
    const id = optionalString(camera.id);
    const image = optionalString(camera.img);
    const latitude = optionalNumber(camera.lat);
    const longitude = optionalNumber(camera.lng);
    const taken = /^\w+_(\d{4})_(\d\d)_(\d\d)_(\d\d)(\d\d)\.jpg$/.exec(image ?? "");
    if (!id || !taken || latitude === undefined || longitude === undefined) return [];
    const [year, month, day, hour, minute] = taken.slice(1).map(Number) as [number, number, number, number, number];
    const at = Date.UTC(year, month - 1, day, hour, minute);
    if (now - at > TOO_OLD) return [];
    return [{ id: `buoy-${id}`, ...buoyName(optionalString(camera.name) ?? id), latitude, longitude, image: IMAGES + image, takenAt: new Date(at).toISOString(), ...measured.get(id) }];
  });
}
