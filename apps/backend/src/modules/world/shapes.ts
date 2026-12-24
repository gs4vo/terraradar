import { AlertLevel } from "../alerts/alerts.types";
import { countries } from "./gdacs.provider";

export type Point = [longitude: number, latitude: number];

/** O contorno de um desastre real, no tamanho verdadeiro. */
export interface DisasterShape {
  id: string;
  kind: "storm" | "flood" | "fire";
  title: string;
  place?: string;
  time: string;
  outline: Point[];
  url: string;
}

export interface ShapeSource extends Omit<DisasterShape, "outline"> {
  geometry: string;
}

interface Listed {
  properties?: {
    eventtype?: string;
    eventid?: number;
    eventname?: string;
    alertlevel?: string;
    iscurrent?: string;
    country?: string;
    todate?: string;
    url?: { report?: string; geometry?: string };
    severitydata?: { severity?: number };
  };
}

const KINDS = { TC: "storm", FL: "flood", WF: "fire" } as const;
const LEVELS: Record<string, AlertLevel> = { green: 1, orange: 2, red: 3 };
const LIMITS = { storm: 4, flood: 4, fire: 3 };

/** Os mais graves de cada tipo: o GDACS pede poucos acessos, e cada contorno é uma consulta. */
export function chooseShapes(features: Listed[]): ShapeSource[] {
  const found = features.flatMap(({ properties: p = {} }) => {
    const kind = KINDS[p.eventtype as keyof typeof KINDS];
    const geometry = p.url?.geometry;
    if (!kind || !p.eventid || !p.todate || p.iscurrent !== "true" || !geometry?.startsWith("https://www.gdacs.org/")) return [];
    const name = p.eventname?.replace(/-\d+$/, "").toLowerCase().replace(/(^|\s)\S/g, (letter) => letter.toUpperCase());
    return [
      {
        id: `gdacs-${p.eventid}`,
        kind,
        title: kind === "storm" ? `Ciclone ${name ?? ""}`.trim() : kind === "flood" ? "Enchente" : "Incêndio",
        place: countries(p.country ?? ""),
        time: `${p.todate}Z`,
        url: p.url?.report?.startsWith("https://www.gdacs.org/") ? p.url.report : "https://www.gdacs.org/",
        geometry,
        weight: (LEVELS[p.alertlevel?.toLowerCase() ?? ""] ?? 1) * 1e7 + (p.severitydata?.severity ?? 0)
      }
    ];
  });
  return (["storm", "flood", "fire"] as const).flatMap((kind) =>
    found
      .filter((shape) => shape.kind === kind)
      .sort((a, b) => b.weight - a.weight)
      .slice(0, LIMITS[kind])
      .map(({ weight: _, ...shape }) => shape)
  );
}

interface Drawn {
  geometry?: { type?: string; coordinates?: unknown };
  properties?: { Class?: string; polygonlabel?: string };
}

const MAX_KM2 = 2_000_000;
const MIN_KM2 = 20;

/** Do ciclone, onde o vento passa de 60 km/h na última medição; do resto, a área atingida. */
export function outlineOf(kind: DisasterShape["kind"], features: Drawn[]): Point[] | null {
  const wanted = features.find(({ properties: p = {} }) =>
    // O contorno com data no nome é um instante; "60 km/h" é o caminho todo.
    kind === "storm" ? p.Class === "Poly_Green" && /^\d\d\/\d\d /.test(p.polygonlabel ?? "") : p.Class === "Poly_Affected" || p.Class === "Poly_area"
  )?.geometry;
  const polygons = (wanted?.type === "Polygon" ? [wanted.coordinates] : wanted?.type === "MultiPolygon" ? wanted.coordinates : []) as Point[][][];
  const [largest] = polygons.map(([ring]) => ring ?? []).sort((a, b) => areaKm2(b) - areaKm2(a));
  if (!largest || largest.length < 4) return null;
  const area = areaKm2(largest);
  return area >= MIN_KM2 && area <= MAX_KM2 ? simplify(largest) : null;
}

export function areaKm2(ring: Point[]): number {
  const rad = Math.PI / 180;
  let sum = 0;
  ring.forEach(([x, y], i) => {
    const [nextX, nextY] = ring[(i + 1) % ring.length]!;
    sum += (nextX - x) * rad * (2 + Math.sin(y * rad) + Math.sin(nextY * rad));
  });
  return Math.abs((sum * 6371 ** 2) / 2);
}

/** Tira os pontos que não mudam o desenho (Douglas-Peucker). */
function simplify(ring: Point[]): Point[] {
  const xs = ring.map(([x]) => x);
  const ys = ring.map(([, y]) => y);
  const tolerance = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 300;
  const keep = new Set([0, ring.length - 1]);
  // Um anel começa e termina no mesmo ponto: dividir ao meio evita medir a distância até uma reta de tamanho zero.
  const middle = Math.floor(ring.length / 2);
  keep.add(middle);
  const pending: Array<[number, number]> = [[0, middle], [middle, ring.length - 1]];
  while (pending.length > 0) {
    const [from, to] = pending.pop()!;
    const [ax, ay] = ring[from]!;
    const [bx, by] = ring[to]!;
    const length = Math.hypot(bx - ax, by - ay) || 1e-9;
    let farthest = 0;
    let index = -1;
    for (let i = from + 1; i < to; i++) {
      const [x, y] = ring[i]!;
      const distance = Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / length;
      if (distance > farthest) [farthest, index] = [distance, i];
    }
    if (farthest > tolerance) {
      keep.add(index);
      pending.push([from, index], [index, to]);
    }
  }
  const round = (value: number) => Math.round(value * 10_000) / 10_000;
  return ring.filter((_, i) => keep.has(i)).map(([x, y]) => [round(x), round(y)]);
}
