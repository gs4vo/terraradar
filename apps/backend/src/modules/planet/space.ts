import { isRecord } from "../../common/utils/records";

export interface Asteroid {
  name: string;
  /** Quando passa mais perto. */
  time: string;
  km: number;
  /** Tamanho estimado pelo brilho, em metros. */
  from: number;
  to: number;
  speedKmh: number;
}

export interface Fireball {
  id: string;
  time: string;
  latitude: number;
  longitude: number;
  /** Energia da explosão, em quilotons de TNT. */
  kilotons: number;
  altitudeKm?: number;
  speedKmh?: number;
}

export interface SpaceRocks {
  asteroids: Asteroid[];
  fireballs: Fireball[];
}

const AU_KM = 149_597_870.7;
const YEAR = 365 * 86_400_000;
const day = (time: number) => new Date(time).toISOString().slice(0, 10);

/** Até umas 8 vezes a distância da Lua, no próximo mês. */
export const asteroidsUrl = (now: number) =>
  `https://ssd-api.jpl.nasa.gov/cad.api?${new URLSearchParams({ "dist-max": "0.02", "date-min": day(now), "date-max": day(now + 30 * 86_400_000), sort: "date" })}`;
export const fireballsUrl = (now: number) => `https://ssd-api.jpl.nasa.gov/fireball.api?${new URLSearchParams({ "date-min": day(now - YEAR), "req-loc": "true" })}`;

/** As duas fontes da NASA mandam os nomes das colunas separados das linhas. */
function rows(answer: unknown): Array<Record<string, string | null>> {
  if (!isRecord(answer) || !Array.isArray(answer.fields) || !Array.isArray(answer.data)) return [];
  const fields = answer.fields as string[];
  return (answer.data as Array<Array<string | null>>).map((cells) => Object.fromEntries(fields.map((field, i) => [field, cells[i] ?? null])));
}

const size = (brightness: number, reflects: number) => (1_329_000 / Math.sqrt(reflects)) * 10 ** (-brightness / 5);
const nice = (meters: number) => (meters < 10 ? Math.max(1, Math.round(meters)) : meters < 100 ? Math.round(meters / 5) * 5 : Math.round(meters / 10) * 10);
const number = (cell: string | null | undefined) => (cell === null || cell === undefined || cell === "" || !Number.isFinite(Number(cell)) ? undefined : Number(cell));

export function toAsteroids(answer: unknown): Asteroid[] {
  return rows(answer).flatMap((row): Asteroid[] => {
    const time = Date.parse(`${row.cd} UTC`);
    const distance = number(row.dist);
    const brightness = number(row.h);
    if (!row.des || Number.isNaN(time) || distance === undefined || brightness === undefined) return [];
    return [
      {
        name: row.des,
        time: new Date(time).toISOString(),
        km: Math.round((distance * AU_KM) / 1000) * 1000,
        // Pedra clara ou escura: o mesmo brilho serve para tamanhos bem diferentes.
        from: nice(size(brightness, 0.25)),
        to: nice(size(brightness, 0.05)),
        speedKmh: Math.round((number(row.v_rel) ?? 0) * 3600)
      }
    ];
  });
}

export function toFireballs(answer: unknown): Fireball[] {
  return rows(answer).flatMap((row): Fireball[] => {
    const time = Date.parse(`${row.date?.replace(" ", "T")}Z`);
    const latitude = number(row.lat);
    const longitude = number(row.lon);
    const kilotons = number(row["impact-e"]);
    if (Number.isNaN(time) || latitude === undefined || longitude === undefined || kilotons === undefined) return [];
    const speed = number(row.vel);
    return [
      {
        id: `meteor-${time}`,
        time: new Date(time).toISOString(),
        latitude: row["lat-dir"] === "S" ? -latitude : latitude,
        longitude: row["lon-dir"] === "W" ? -longitude : longitude,
        kilotons,
        altitudeKm: number(row.alt),
        speedKmh: speed === undefined ? undefined : Math.round(speed * 3600)
      }
    ];
  });
}
