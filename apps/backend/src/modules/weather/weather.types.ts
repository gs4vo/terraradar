export interface WeatherForecastDay {
  date: string;
  minTemperatureC?: number;
  maxTemperatureC?: number;
  precipitationProbabilityPercent?: number;
  weatherCode?: number;
  summary?: string;
}

export interface WeatherConditions {
  source: "Open-Meteo";
  fetchedAt: string;
  latitude: number;
  longitude: number;
  timezone?: string;
  current: {
    observedAt?: string;
    temperatureC?: number;
    feelsLikeC?: number;
    humidityPercent?: number;
    precipitationMm?: number;
    rainMm?: number;
    windKmh?: number;
    windDirectionDegrees?: number;
    pressureHpa?: number;
    weatherCode?: number;
    summary?: string;
  };
  forecast: WeatherForecastDay[];
}

export interface WeatherProvider {
  getCurrentWeather(lat: number, lon: number): Promise<WeatherConditions>;
}

export const WEATHER_PROVIDER = Symbol("WEATHER_PROVIDER");
