import { dayLabel, HOURS_SHOWN, hourOf } from "./forecast";
import { clamp } from "./math";
import { HourForecast } from "./types";

export interface ActivityResult {
  id: string;
  name: string;
  /** Nota de 0 a 1 para cada uma das próximas 24 horas. */
  scores: number[];
  best: number;
  from: number;
  to: number;
  good: boolean;
  when: string;
  why: string;
}

type Score = (hour: HourForecast, index: number, all: HourForecast[]) => number;

const GOOD = 0.35;
const GREAT = 0.6;

/** 0 fora de [a, d], 1 dentro de [b, c], e rampa entre eles. */
const band = (value: number, a: number, b: number, c: number, d: number) => {
  if (value <= a || value >= d) return 0;
  if (value < b) return (value - a) / (b - a);
  return value > c ? (d - value) / (d - c) : 1;
};
const dry = (hour: HourForecast) => (hour.code >= 51 ? 0.3 : 1) * clamp(1 - (hour.rainChance - 10) / 45);
const softSun = (uv: number, mild: number, strong: number) => (uv >= 8 ? strong : uv >= 6 ? mild : 1);
const between = (hour: HourForecast, from: number, to: number) => {
  const value = hourOf(hour.time);
  return from <= to ? value >= from && value <= to : value >= from || value <= to;
};

const ACTIVITIES: Array<{ id: string; name: string; score: Score }> = [
  {
    id: "run",
    name: "Correr ou caminhar",
    score: (h) => (between(h, 5, 21) ? band(h.feelsLike, 2, 12, 22, 35) * dry(h) * softSun(h.uv, 0.6, 0.2) : 0)
  },
  {
    id: "laundry",
    name: "Secar roupa no varal",
    score: (h) =>
      h.isDay
        ? dry(h) *
          clamp((95 - h.humidity) / 40) *
          clamp(0.45 + h.windKmh / 25) *
          clamp(1.1 - h.cloudCover / 220) *
          band(h.temperature, 6, 22, 45, 50)
        : 0
  },
  {
    id: "beach",
    name: "Piscina ou praia",
    score: (h) =>
      h.isDay
        ? band(h.feelsLike, 22, 28, 38, 44) *
          dry(h) *
          (h.uv >= 9 ? 0.35 : h.uv >= 7 ? 0.65 : h.uv >= 1 ? 1 : 0.4) *
          clamp(1.2 - h.cloudCover / 200)
        : 0
  },
  {
    id: "dog",
    name: "Passear com o cachorro",
    // Com sol forte, o asfalto queima as patas muito antes de o ar parecer quente.
    score: (h) => (between(h, 6, 22) ? band(h.feelsLike, 2, 12, 24, 34) * dry(h) * softSun(h.uv, 0.35, 0.05) : 0)
  },
  {
    id: "barbecue",
    name: "Churrasco",
    score: (h) =>
      between(h, 11, 22) ? band(h.feelsLike, 10, 18, 29, 40) * dry(h) * clamp(1.4 - h.windKmh / 40) : 0
  },
  {
    id: "car",
    name: "Lavar o carro",
    score: (h, index, all) => {
      const ahead = Math.max(...all.slice(index, index + 12).map((next) => next.rainChance));
      return h.isDay ? clamp(1.1 - ahead / 60) * band(h.temperature, 8, 16, 30, 42) * softSun(h.uv, 0.8, 0.5) : 0;
    }
  },
  {
    id: "sleep",
    name: "Dormir de janela aberta",
    score: (h) => (between(h, 22, 6) ? band(h.feelsLike, 10, 16, 22, 28) * dry(h) : 0)
  }
];

export function rankActivities(all: HourForecast[]): ActivityResult[] {
  const hours = all.slice(0, HOURS_SHOWN);
  const reference = hours[0]!.time;

  return ACTIVITIES.map(({ id, name, score }) => {
    const scores = hours.map((hour, index) => score(hour, index, all));
    const top = Math.max(...scores);
    const best = scores.indexOf(top);
    const good = top >= GOOD;
    const fits = (index: number) => scores[index]! >= Math.max(GOOD, top * 0.82);

    let from = best;
    let to = best;
    while (from > 0 && fits(from - 1)) from -= 1;
    while (to < hours.length - 1 && fits(to + 1)) to += 1;

    const hour = hours[best]!;
    if (!good) {
      return { id, name, scores, best, from, to, good, when: "Nenhuma hora boa nas próximas 24 h", why: "" };
    }

    const start = hours[from]!;
    const rain = hour.rainChance < 15 ? "sem chuva prevista" : `chuva ${hour.rainChance}%`;
    return {
      id,
      name,
      scores,
      best,
      from,
      to,
      good,
      when: `${dayLabel(start.time, reference)}, ${hourOf(start.time)}h às ${(hourOf(hours[to]!.time) + 1) % 24}h${
        top < GREAT ? ", dá para encarar" : ""
      }`,
      why: `${Math.round(hour.temperature)}°, ${rain}${hour.uv >= 1 ? `, UV ${Math.round(hour.uv)}` : ""}`
    };
  }).sort((a, b) => Number(b.good) - Number(a.good));
}
