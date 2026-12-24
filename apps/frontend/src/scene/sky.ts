import { clamp, clockToHours, lerp } from "../lib/math";
import { CurrentWeather, DayForecast, HourForecast } from "../lib/types";
import { hourOf } from "../lib/forecast";

/** Topo do céu, horizonte, paisagem ao fundo, paisagem à frente e chão. */
export type Palette = [string, string, string, string, string];

const SKY: Record<"night" | "dusk" | "day" | "grey" | "storm", Palette> = {
  night: ["#14163f", "#4a4a92", "#3c4288", "#2b306e", "#1f2356"],
  dusk: ["#3a3f8c", "#ff9a76", "#a85a7e", "#75416f", "#48295a"],
  day: ["#1768b0", "#9fdcf5", "#5fa9a0", "#2b7f86", "#0d4f77"],
  grey: ["#4a6a80", "#c3d6de", "#7f9fa3", "#567e86", "#2d4c5c"],
  storm: ["#2f4354", "#8aa1ac", "#587482", "#3a5567", "#22343f"]
};

const channels = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

export function mixColor(from: string, to: string, amount: number): string {
  const target = channels(to);
  return `#${channels(from)
    .map((value, index) =>
      Math.round(lerp(value, target[index]!, amount))
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`;
}

const mixPalette = (from: Palette, to: Palette, amount: number) =>
  from.map((color, index) => mixColor(color, to[index]!, amount)) as Palette;

export interface SkyState {
  /** Hora local fracionada, 0 a 24. */
  hour: number;
  temperature: number;
  palette: Palette;
  cloudColor: string;
  /** 0 de dia, 1 de noite. */
  night: number;
  /** Horas desde o nascer (ou até o pôr) do sol; negativo à noite. */
  daylight: number;
  /** Fração do percurso do sol e da lua no céu. */
  sun: number;
  moon: number;
  clouds: number;
  rain: boolean;
  snow: boolean;
  storm: boolean;
  heavy: boolean;
}

export interface SkyInput {
  now: CurrentWeather;
  hours: HourForecast[];
  days: DayForecast[];
}

export function skyAt({ now, hours, days }: SkyInput, time: number): SkyState {
  const nearest = hours[Math.round(time)]!;
  const index = Math.min(hours.length - 2, Math.floor(time));
  const from = hours[index]!;
  const to = hours[index + 1]!;
  const progress = time - index;
  const code = Math.round(time) === 0 ? now.code : nearest.code;

  const storm = code >= 95;
  const snow = (code >= 70 && code < 80) || code === 85 || code === 86;
  const wet = code >= 51;
  const heavy = storm || (code >= 61 && code < 70) || code >= 80;
  const fog = code >= 45 && code < 50;
  const clouds = Math.max(lerp(from.cloudCover, to.cloudCover, progress) / 100, wet || fog ? 0.85 : 0);
  const hour = (hourOf(hours[0]!.time) + time) % 24;

  const today = days[0];
  let daylight: number;
  let sun = 0.5;
  let moon = 0.5;
  if (today?.sunrise && today.sunset) {
    const rise = clockToHours(today.sunrise);
    const set = clockToHours(today.sunset);
    const length = set > rise ? set - rise : set + 24 - rise;
    const since = (hour - rise + 24) % 24;
    // Perto do nascer, "since" dá a volta (23,9 h): a distância com sinal resolve os dois lados.
    const signed = since > (24 + length) / 2 ? since - 24 : since;
    daylight = Math.min(signed, length - signed);
    sun = signed / length;
    moon = ((since - length + 24) % 24) / (24 - length);
  } else {
    // Verão ou inverno polar: o sol não nasce nem se põe.
    daylight = nearest.isDay ? 3 : -3;
  }

  const day = mixPalette(SKY.day, storm ? SKY.storm : SKY.grey, storm ? 1 : wet || fog ? 0.95 : clouds ** 1.5 * 0.85);
  const dusk = mixPalette(SKY.dusk, SKY.grey, clouds * 0.3);
  const dark = mixPalette(SKY.night, SKY.storm, storm ? 0.5 : clouds * 0.22);
  const night = clamp(-daylight / 1.2);
  const palette =
    daylight >= 1.6
      ? day
      : daylight >= 0
        ? mixPalette(dusk, day, daylight / 1.6)
        : mixPalette(dusk, dark, clamp(-daylight / 1.3));

  return {
    hour,
    temperature: Math.round(time) === 0 && time < 0.5 ? now.temperature : lerp(from.temperature, to.temperature, progress),
    palette,
    cloudColor: mixColor("#ffffff", palette[1], night > 0.4 ? 0.45 : storm ? 0.45 : 0.08),
    night,
    daylight,
    sun,
    moon,
    clouds,
    rain: wet && !snow,
    snow,
    storm,
    heavy
  };
}
