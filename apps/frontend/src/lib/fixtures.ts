import { DayForecast, Forecast, HourForecast } from "./types";

/** Dados de teste: dia limpo e ameno, com o que o teste quiser mudar. */
export function makeForecast(change: (hour: HourForecast, index: number) => Partial<HourForecast> = () => ({})): Forecast {
  const start = Date.UTC(2026, 11, 23, 0);
  const hours = Array.from({ length: 48 }, (_, index): HourForecast => {
    const time = new Date(start + index * 3_600_000).toISOString().slice(0, 16);
    const clock = index % 24;
    const isDay = clock >= 6 && clock < 19;
    const base: HourForecast = {
      time,
      temperature: 20,
      feelsLike: 20,
      humidity: 60,
      rainChance: 0,
      rainMm: 0,
      code: 0,
      isDay,
      cloudCover: 0,
      windKmh: 10,
      uv: isDay ? 3 : 0
    };
    return { ...base, ...change(base, index) };
  });
  const days = Array.from({ length: 8 }, (_, index): DayForecast => ({
    date: new Date(start + index * 86_400_000).toISOString().slice(0, 10),
    code: 0,
    max: 26,
    min: 16,
    rainChance: 0,
    rainMm: 0,
    uvMax: 6,
    sunrise: "06:00",
    sunset: "19:00"
  }));
  return {
    source: "teste",
    fetchedAt: "2026-12-23T03:00:00.000Z",
    timezone: "America/Sao_Paulo",
    utcOffsetSeconds: -10_800,
    elevation: 700,
    coastal: false,
    now: { ...hours[0]!, time: "2026-12-23T00:15" },
    hours,
    days
  };
}
