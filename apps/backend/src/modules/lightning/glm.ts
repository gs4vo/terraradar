import { File } from "jsfive";

/** Os raios que o satélite viu em 20 segundos. */
export interface LightningFrame {
  /** Começo dos 20 segundos, em milissegundos. */
  at: number;
  /** De três em três: longitude e latitude em centésimos de grau, e os segundos depois de `at`. */
  flashes: number[];
}

export const BUCKET = "https://noaa-goes19.s3.amazonaws.com/";
const FOLDER = "GLM-L2-LCFA/";
/** Escala das horas dentro do arquivo, fixa no formato da NOAA. */
const SECONDS = 0.00038147560553625226;

const two = (value: number) => String(value).padStart(2, "0");
const three = (value: number) => String(value).padStart(3, "0");

/** O nome que um arquivo começado neste instante teria: serve para pedir só os seguintes. */
export function keyAt(time: number): string {
  const date = new Date(time);
  const year = date.getUTCFullYear();
  const day = three(Math.floor((time - Date.UTC(year, 0, 1)) / 86_400_000) + 1);
  const [hour, minute, second] = [date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds()].map(two);
  return `${FOLDER}${year}/${day}/${hour}/OR_GLM-L2-LCFA_G19_s${year}${day}${hour}${minute}${second}0`;
}

export const listUrl = (after: string) => `${BUCKET}?${new URLSearchParams({ "list-type": "2", prefix: FOLDER, "start-after": after, "max-keys": "100" })}`;

export const keysIn = (xml: string): string[] => [...xml.matchAll(/<Key>([^<]+\.nc)<\/Key>/g)].map((match) => match[1]!);

export function startOf(key: string): number | undefined {
  const match = /_s(\d{4})(\d{3})(\d{2})(\d{2})(\d{2})/.exec(key);
  if (!match) return undefined;
  const [year, day, hour, minute, second] = match.slice(1).map(Number) as [number, number, number, number, number];
  return Date.UTC(year, 0, day, hour, minute, second);
}

interface Columns {
  latitudes: ArrayLike<number>;
  longitudes: ArrayLike<number>;
  /** Zero quando a detecção é boa. */
  quality: ArrayLike<number>;
  offsets: ArrayLike<number>;
}

export function toFrame(at: number, { latitudes, longitudes, quality, offsets }: Columns): LightningFrame {
  const flashes: number[] = [];
  for (let i = 0; i < latitudes.length; i++) {
    if (quality[i] !== 0) continue;
    // Guardado como número sem sinal, mas lido com sinal.
    const raw = offsets[i]! < 0 ? offsets[i]! + 65_536 : offsets[i]!;
    const second = Math.max(0, Math.min(20, Math.round(raw * SECONDS - 5)));
    flashes.push(Math.round(longitudes[i]! * 100), Math.round(latitudes[i]! * 100), second);
  }
  return { at, flashes };
}

export function readFrame(at: number, buffer: ArrayBuffer): LightningFrame {
  const file = new File(buffer, "glm.nc");
  const column = (name: string) => file.get(name)?.value ?? [];
  return toFrame(at, {
    latitudes: column("flash_lat"),
    longitudes: column("flash_lon"),
    quality: column("flash_quality_flag"),
    offsets: column("flash_time_offset_of_first_event")
  });
}
