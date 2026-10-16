import { Injectable } from "@nestjs/common";
import { HttpClientService } from "../../common/http/http-client.service";
import { optionalNumber, optionalString } from "../../common/utils/records";
import { WeatherConditions, WeatherProvider } from "./weather.types";

interface OpenMeteoCurrent {
  time?: string;
  temperature_2m?: number;
  apparent_temperature?: number;
  relative_humidity_2m?: number;
  precipitation?: number;
  rain?: number;
  weather_code?: number;
  surface_pressure?: number;
  wind_speed_10m?: number;
  wind_direction_10m?: number;
}

interface OpenMeteoDaily {
  time?: string[];
  temperature_2m_max?: number[];
  temperature_2m_min?: number[];
  precipitation_probability_max?: number[];
  weather_code?: number[];
}

interface OpenMeteoResponse {
  latitude: number;
  longitude: number;
  timezone?: string;
  current?: OpenMeteoCurrent;
  daily?: OpenMeteoDaily;
}

@Injectable()
export class OpenMeteoProvider implements WeatherProvider {
  constructor(private readonly http: HttpClientService) {}

  async getCurrentWeather(lat: number, lon: number): Promise<WeatherConditions> {
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.searchParams.set("latitude", lat.toFixed(5));
    url.searchParams.set("longitude", lon.toFixed(5));
    url.searchParams.set(
      "current",
      [
        "temperature_2m",
        "relative_humidity_2m",
        "apparent_temperature",
        "precipitation",
        "rain",
        "weather_code",
        "surface_pressure",
        "wind_speed_10m",
        "wind_direction_10m"
      ].join(",")
    );
    url.searchParams.set(
      "daily",
      [
        "temperature_2m_max",
        "temperature_2m_min",
        "precipitation_probability_max",
        "weather_code"
      ].join(",")
    );
    url.searchParams.set("forecast_days", "3");
    url.searchParams.set("timezone", "auto");
    url.searchParams.set("wind_speed_unit", "kmh");

    const response = await this.http.getJson<OpenMeteoResponse>(url.toString(), {
      timeoutMs: 7000
    });
    const current = response.current ?? {};

    return {
      source: "Open-Meteo",
      fetchedAt: new Date().toISOString(),
      latitude: response.latitude,
      longitude: response.longitude,
      timezone: optionalString(response.timezone),
      current: {
        observedAt: optionalString(current.time),
        temperatureC: optionalNumber(current.temperature_2m),
        feelsLikeC: optionalNumber(current.apparent_temperature),
        humidityPercent: optionalNumber(current.relative_humidity_2m),
        precipitationMm: optionalNumber(current.precipitation),
        rainMm: optionalNumber(current.rain),
        windKmh: optionalNumber(current.wind_speed_10m),
        windDirectionDegrees: optionalNumber(current.wind_direction_10m),
        pressureHpa: optionalNumber(current.surface_pressure),
        weatherCode: optionalNumber(current.weather_code),
        summary: getWeatherCodeSummary(current.weather_code)
      },
      forecast: buildForecast(response.daily)
    };
  }
}

function buildForecast(daily?: OpenMeteoDaily) {
  const dates = daily?.time ?? [];
  return dates.map((date, index) => {
    const weatherCode = daily?.weather_code?.[index];
    return {
      date,
      maxTemperatureC: daily?.temperature_2m_max?.[index],
      minTemperatureC: daily?.temperature_2m_min?.[index],
      precipitationProbabilityPercent: daily?.precipitation_probability_max?.[index],
      weatherCode,
      summary: getWeatherCodeSummary(weatherCode)
    };
  });
}

function getWeatherCodeSummary(code?: number): string | undefined {
  if (typeof code !== "number") {
    return undefined;
  }

  const summaries = new Map<number, string>([
    [0, "Céu limpo"],
    [1, "Predominantemente limpo"],
    [2, "Parcialmente nublado"],
    [3, "Nublado"],
    [45, "Nevoeiro"],
    [48, "Nevoeiro com geada"],
    [51, "Garoa leve"],
    [53, "Garoa moderada"],
    [55, "Garoa intensa"],
    [61, "Chuva leve"],
    [63, "Chuva moderada"],
    [65, "Chuva forte"],
    [71, "Neve leve"],
    [73, "Neve moderada"],
    [75, "Neve forte"],
    [80, "Pancadas de chuva leves"],
    [81, "Pancadas de chuva moderadas"],
    [82, "Pancadas de chuva intensas"],
    [95, "Tempestade"],
    [96, "Tempestade com granizo"],
    [99, "Tempestade com granizo intenso"]
  ]);

  return summaries.get(code) ?? `Código meteorológico ${code}`;
}
