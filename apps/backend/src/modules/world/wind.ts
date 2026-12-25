import { WindField } from "./world.types";

/** Modelo GFS da NOAA, servido pela Universidade do Havaí em um formato fácil de ler. */
const API = "https://pae-paha.pacioos.hawaii.edu/erddap/griddap/ncep_global.json";
const STEP = 2;
const COLUMNS = 360 / STEP;
const ROWS = 180 / STEP + 1;
const KMH = 3.6;

export function windUrl(now: number): string {
  const hour = `${new Date(now).toISOString().slice(0, 13)}:00:00Z`;
  // A grade da fonte é de meio grau: um ponto a cada quatro.
  const area = `[(${hour})][(-90):${STEP * 2}:(90)][(0):${STEP * 2}:(359.5)]`;
  return `${API}?${encodeURIComponent(`ugrd10m${area},vgrd10m${area}`)}`;
}

export interface ErddapTable {
  table?: { columnNames?: string[]; rows?: Array<Array<string | number | null>> };
}

/** Do norte para o sul, a partir da longitude 0 para leste, em km/h inteiros. */
export function toWind({ table }: ErddapTable): WindField {
  const [time, latitude, longitude, u, v] = ["time", "latitude", "longitude", "ugrd10m", "vgrd10m"].map((name) => table?.columnNames?.indexOf(name) ?? -1);
  const rows = table?.rows ?? [];
  const east = new Array<number>(ROWS * COLUMNS).fill(0);
  const north = new Array<number>(ROWS * COLUMNS).fill(0);
  let filled = 0;
  for (const row of rows) {
    const [x, y] = [row[u!], row[v!]];
    if (typeof x !== "number" || typeof y !== "number") continue;
    const index = ((90 - Number(row[latitude!])) / STEP) * COLUMNS + Number(row[longitude!]) / STEP;
    if (!Number.isInteger(index) || index < 0 || index >= east.length) continue;
    east[index] = Math.round(x * KMH);
    north[index] = Math.round(y * KMH);
    filled += 1;
  }
  const moment = Date.parse(String(rows[0]?.[time!]));
  if (filled < east.length * 0.95 || Number.isNaN(moment)) throw new Error("O vento veio incompleto ou em um formato desconhecido");
  return { time: moment, step: STEP, columns: COLUMNS, rows: ROWS, east, north };
}
