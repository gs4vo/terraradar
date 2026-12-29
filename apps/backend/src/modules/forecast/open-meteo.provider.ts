import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { distanceToCoastKm } from "../../common/geo/coast";
import { HttpClientService } from "../../common/http/http-client.service";
import { Forecast } from "./forecast.types";

type Series = Array<number | null> | undefined;

export interface OpenMeteoResponse {
  elevation?: number;
  timezone?: string;
  utc_offset_seconds?: number;
  current?: Record<string, number | string | null>;
  hourly?: { time?: string[] } & Record<string, Series | string[]>;
  daily?: { time?: string[] } & Record<string, Series | string[]>;
}

const CURRENT = [
  "temperature_2m",
  "apparent_temperature",
  "relative_humidity_2m",
  "wind_speed_10m",
  "wind_direction_10m",
  "wind_gusts_10m",
  "weather_code",
  "is_day"
];
const HOURLY = [
  "temperature_2m",
  "apparent_temperature",
  "relative_humidity_2m",
  "precipitation_probability",
  "precipitation",
  "weather_code",
  "is_day",
  "cloud_cover",
  "wind_speed_10m",
  "uv_index"
];
const DAILY = [
  "weather_code",
  "temperature_2m_max",
  "temperature_2m_min",
  "precipitation_probability_max",
  "precipitation_sum",
  "uv_index_max",
  "sunrise",
  "sunset"
];

const COASTAL_KM = 15;

@Injectable()
export class OpenMeteoProvider {
  constructor(private readonly http: HttpClientService) {}

  async getForecast(latitude: number, longitude: number): Promise<Forecast> {
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.searchParams.set("latitude", String(latitude));
    url.searchParams.set("longitude", String(longitude));
    url.searchParams.set("current", CURRENT.join(","));
    url.searchParams.set("hourly", HOURLY.join(","));
    url.searchParams.set("daily", DAILY.join(","));
    url.searchParams.set("forecast_days", "8");
    url.searchParams.set("timezone", "auto");

    const [response, air] = await Promise.all([
      this.http.getJson<OpenMeteoResponse>(url.toString(), { timeoutMs: 8000 }),
      this.getAir(latitude, longitude)
    ]);
    return { ...toForecast(response, distanceToCoastKm(latitude, longitude) <= COASTAL_KM), air };
  }

  /** O ar é um complemento: se a fonte demorar ou cair, a previsão sai sem ele. */
  private async getAir(latitude: number, longitude: number): Promise<number | undefined> {
    const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${latitude}&longitude=${longitude}&current=us_aqi`;
    try {
      const { current } = await this.http.getJson<OpenMeteoResponse>(url, { timeoutMs: 4000 });
      return typeof current?.us_aqi === "number" ? Math.round(current.us_aqi) : undefined;
    } catch {
      return undefined;
    }
  }
}

export function toForecast(response: OpenMeteoResponse, coastal: boolean, fetchedAt = new Date()): Forecast {
  const { current, hourly, daily } = response;
  const hourTimes = hourly?.time ?? [];
  const dayTimes = daily?.time ?? [];
  const observedAt = typeof current?.time === "string" ? current.time : undefined;

  if (!observedAt || hourTimes.length === 0 || dayTimes.length === 0) {
    throw new ServiceUnavailableException("A previsão veio incompleta da fonte");
  }

  const now = (key: string) => Number(current?.[key] ?? 0);
  const hour = (key: string, index: number) => Number((hourly?.[key] as Series)?.[index] ?? 0);
  const day = (key: string, index: number) => Number((daily?.[key] as Series)?.[index] ?? 0);
  const start = Math.max(0, hourTimes.indexOf(`${observedAt.slice(0, 13)}:00`));

  return {
    source: "Open-Meteo",
    fetchedAt: fetchedAt.toISOString(),
    timezone: response.timezone ?? "UTC",
    utcOffsetSeconds: response.utc_offset_seconds ?? 0,
    elevation: Math.round(response.elevation ?? 0),
    coastal,
    now: {
      time: observedAt,
      temperature: now("temperature_2m"),
      feelsLike: now("apparent_temperature"),
      humidity: now("relative_humidity_2m"),
      windKmh: now("wind_speed_10m"),
      windFrom: now("wind_direction_10m"),
      gustKmh: now("wind_gusts_10m"),
      code: now("weather_code"),
      isDay: now("is_day") === 1
    },
    hours: hourTimes.slice(start).map((time, offset) => {
      const index = start + offset;
      return {
        time,
        temperature: hour("temperature_2m", index),
        feelsLike: hour("apparent_temperature", index),
        humidity: hour("relative_humidity_2m", index),
        rainChance: hour("precipitation_probability", index),
        rainMm: hour("precipitation", index),
        code: hour("weather_code", index),
        isDay: hour("is_day", index) === 1,
        cloudCover: hour("cloud_cover", index),
        windKmh: hour("wind_speed_10m", index),
        uv: hour("uv_index", index)
      };
    }),
    days: dayTimes.map((date, index) => ({
      date,
      code: day("weather_code", index),
      max: day("temperature_2m_max", index),
      min: day("temperature_2m_min", index),
      rainChance: day("precipitation_probability_max", index),
      rainMm: day("precipitation_sum", index),
      uvMax: day("uv_index_max", index),
      ...sunTimes(clock(daily?.sunrise, index, date), clock(daily?.sunset, index, date))
    }))
  };
}

/** Perto dos polos o sol pode não nascer ou não se pôr: a fonte então repete o mesmo horário nos dois campos. */
export function sunTimes(sunrise?: string, sunset?: string): { sunrise?: string; sunset?: string } {
  return sunrise && sunset && sunrise !== sunset ? { sunrise, sunset } : {};
}

function clock(series: Series | string[], index: number, date: string): string | undefined {
  const value = series?.[index];
  // O pôr do sol pode cair depois da meia-noite; datas distantes são o "vazio" da fonte (1970).
  const distance = typeof value === "string" ? Math.abs(Date.parse(value) - Date.parse(date)) : NaN;
  return distance <= 2 * 86_400_000 ? String(value).slice(11, 16) : undefined;
}
