export interface HourForecast {
  /** Hora local do lugar, sem fuso: 2026-12-24T14:00 */
  time: string;
  temperature: number;
  feelsLike: number;
  humidity: number;
  rainChance: number;
  rainMm: number;
  code: number;
  isDay: boolean;
  cloudCover: number;
  windKmh: number;
  uv: number;
}

export interface DayForecast {
  date: string;
  code: number;
  max: number;
  min: number;
  rainChance: number;
  rainMm: number;
  uvMax: number;
  /** Hora local HH:mm. Ausente em dias sem nascer ou pôr do sol (regiões polares). */
  sunrise?: string;
  sunset?: string;
}

export interface Forecast {
  source: "Open-Meteo";
  fetchedAt: string;
  timezone: string;
  utcOffsetSeconds: number;
  elevation: number;
  coastal: boolean;
  now: {
    time: string;
    temperature: number;
    feelsLike: number;
    humidity: number;
    windKmh: number;
    /** De onde o vento vem, em graus: 0 é o norte e 90, o leste. */
    windFrom: number;
    gustKmh: number;
    code: number;
    isDay: boolean;
  };
  /** Índice de qualidade do ar (escala dos Estados Unidos, 0 a 500). Ausente se a fonte falhar. */
  air?: number;
  hours: HourForecast[];
  days: DayForecast[];
}
