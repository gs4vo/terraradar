import { Injectable } from "@nestjs/common";
import { HttpClientService } from "../../common/http/http-client.service";
import { optionalString } from "../../common/utils/records";
import { AlertLevel, AlertWithArea, Ring } from "./alerts.types";

export interface InmetAlert {
  id_aviso?: number;
  descricao?: string;
  severidade?: string;
  /** "2026-12-23 12:25", no horário de Brasília. */
  inicio?: string;
  fim?: string;
  poligono?: string;
  riscos?: unknown;
  instrucoes?: unknown;
  encerrado?: boolean;
}

export type InmetResponse = Partial<Record<"hoje" | "futuro", InmetAlert[]>>;

const LEVELS: Record<string, AlertLevel> = { "perigo potencial": 1, perigo: 2, "grande perigo": 3 };

@Injectable()
export class InmetProvider {
  constructor(private readonly http: HttpClientService) {}

  async getAlerts(): Promise<AlertWithArea[]> {
    const response = await this.http.getJson<InmetResponse>("https://apiprevmet3.inmet.gov.br/avisos/ativos", {
      timeoutMs: 30_000,
      headers: { "User-Agent": "TerraRadar/1.0" }
    });
    if (!Array.isArray(response.hoje) && !Array.isArray(response.futuro)) {
      throw new Error("O INMET respondeu em um formato desconhecido");
    }
    return toAlerts(response);
  }
}

export function toAlerts(response: InmetResponse): AlertWithArea[] {
  const alerts = new Map<string, AlertWithArea>();
  // Um aviso que dura vários dias vem repetido em "hoje" e "futuro".
  for (const item of [...(response.hoje ?? []), ...(response.futuro ?? [])]) {
    const title = optionalString(item.descricao);
    const level = LEVELS[(item.severidade ?? "").trim().toLowerCase()];
    const starts = brasilia(item.inicio);
    const ends = brasilia(item.fim);
    const polygons = parseArea(item.poligono);
    if (!item.id_aviso || item.encerrado || !title || !level || !starts || !ends || polygons.length === 0) {
      continue;
    }
    const id = String(item.id_aviso);
    alerts.set(id, { id, title, level, starts, ends, risks: texts(item.riscos), advice: texts(item.instrucoes), polygons });
  }
  return [...alerts.values()];
}

function brasilia(time?: string): string | undefined {
  const [, date, clock] = /^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d)/.exec(time ?? "") ?? [];
  return date && clock ? `${date}T${clock}:00-03:00` : undefined;
}

const texts = (value: unknown): string[] =>
  Array.isArray(value) ? value.flatMap((item) => optionalString(item)?.trim() || []) : [];

function parseArea(raw?: string): Ring[][] {
  try {
    const area = JSON.parse(raw ?? "") as { type?: string; coordinates?: unknown };
    if (area.type === "Polygon") return [area.coordinates as Ring[]];
    return area.type === "MultiPolygon" ? (area.coordinates as Ring[][]) : [];
  } catch {
    return [];
  }
}

export const covers = (polygons: Ring[][], longitude: number, latitude: number) =>
  polygons.some(([outline, ...holes]) => {
    const inside = (ring: Ring) => isInside(ring, longitude, latitude);
    return Boolean(outline) && inside(outline!) && !holes.some(inside);
  });

/** Conta quantas bordas uma linha para o leste cruza: ímpar é dentro. */
function isInside(ring: Ring, x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
