import { kmBetween } from "./nearby";
import { Place } from "./sphere";

export interface LightningResponse {
  /** Hora do servidor: o relógio do aparelho pode estar errado. */
  now: number;
  frames: Array<{ at: number; flashes: number[] }>;
}

export interface Bolt extends Place {
  time: number;
}

export interface Lightning {
  /** Quanto somar ao relógio do aparelho. */
  skew: number;
  /** Começo do último pacote recebido. */
  last: number;
  /** Do mais antigo para o mais novo. */
  bolts: Bolt[];
}

const MINUTE = 60_000;
export const HISTORY = 15 * MINUTE;
/** Os raios aparecem com este atraso, para dar tempo de chegarem e piscarem um a um. */
export const DELAY = 70_000;
const RECENT = 5 * MINUTE;
/** Até aqui faz sentido dizer se a tempestade se aproxima. */
const REGION_KM = 150;
const ENOUGH = 5;

/** Junta os raios novos aos que o app já tem e esquece os antigos. */
export function merge(old: Lightning | undefined, { now, frames }: LightningResponse, clock: number): Lightning {
  const fresh = frames
    .filter(({ at }) => at > (old?.last ?? 0))
    .flatMap(({ at, flashes }) =>
      Array.from({ length: Math.floor(flashes.length / 3) }, (_, i): Bolt => ({
        longitude: flashes[i * 3]! / 100,
        latitude: flashes[i * 3 + 1]! / 100,
        time: at + flashes[i * 3 + 2]! * 1000
      }))
    )
    .sort((a, b) => a.time - b.time);
  return {
    skew: now - clock,
    last: Math.max(old?.last ?? 0, ...frames.map(({ at }) => at)),
    bolts: [...(old?.bolts ?? []), ...fresh].filter(({ time }) => time > now - HISTORY - DELAY)
  };
}

export interface Around {
  /** O mais perto nos últimos 5 minutos. */
  nearest?: { bolt: Bolt; km: number };
  /** Quantos na região nos últimos 15 minutos. */
  count: number;
  trend?: "closer" | "away";
}

/** Os raios em volta de uma cidade até o instante `now`. */
export function around(bolts: Bolt[], city: Place, now: number): Around {
  const all = bolts.filter(({ time }) => time <= now && time > now - HISTORY).map((bolt) => ({ bolt, km: kmBetween(city, bolt) }));
  const recent = all.filter(({ bolt }) => bolt.time > now - RECENT);
  const nearest = recent.reduce<Around["nearest"]>((best, option) => (!best || option.km < best.km ? option : best), undefined);
  const region = all.filter(({ km }) => km <= REGION_KM);

  // A borda da tempestade, e não um raio isolado: a distância que deixa um quinto deles para dentro.
  const edge = (from: number, to: number) => {
    const kms = region.filter(({ bolt }) => bolt.time > now - from && bolt.time <= now - to).map(({ km }) => km).sort((a, b) => a - b);
    return kms.length >= ENOUGH ? kms[Math.floor(kms.length / 5)] : undefined;
  };
  const [before, after] = [edge(HISTORY, 2 * RECENT), edge(RECENT, 0)];
  const moved = before !== undefined && after !== undefined ? after - before : 0;
  return { nearest, count: region.length, trend: moved < -5 ? "closer" : moved > 5 ? "away" : undefined };
}
