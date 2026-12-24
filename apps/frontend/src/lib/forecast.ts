import { CurrentWeather, Forecast, HourForecast } from "./types";

export const HOURS_SHOWN = 24;
const MIN_HOURS = 24;
const MAX_AGE_MS = 24 * 3_600_000;
const AIR_MAX_AGE_MS = 3 * 3_600_000;
/** A partir daqui dizemos que a chuva é provável. */
const LIKELY = 50;
/** Horas vizinhas quase tão chuvosas entram no mesmo período. */
const NEARLY = 40;

export const hourOf = (time: string) => Number(time.slice(11, 13));
export const isSameDay = (a: string, b: string) => a.slice(0, 10) === b.slice(0, 10);

/**
 * Uma previsão guardada envelhece: aqui as horas e os dias que já passaram saem,
 * sempre no relógio do lugar (e não no do aparelho). Devolve null se não sobrar o bastante.
 */
export function alignForecast(forecast: Forecast, nowMs = Date.now()): Forecast | null {
  if (nowMs - Date.parse(forecast.fetchedAt) > MAX_AGE_MS) return null;
  const local = new Date(nowMs + forecast.utcOffsetSeconds * 1000).toISOString();
  const currentHour = `${local.slice(0, 13)}:00`;
  const hours = forecast.hours.filter((hour) => hour.time >= currentHour);
  const days = forecast.days.filter((day) => day.date >= local.slice(0, 10)).slice(0, 7);
  const first = hours[0];
  if (!first || hours.length < MIN_HOURS || days.length === 0) {
    return null;
  }

  const now: CurrentWeather = forecast.now.time.slice(0, 13) === first.time.slice(0, 13) ? forecast.now : first;
  // O ar muda ao longo do dia e não temos a previsão dele: velho, não vale.
  const air = nowMs - Date.parse(forecast.fetchedAt) < AIR_MAX_AGE_MS ? forecast.air : undefined;
  return { ...forecast, now, air, hours, days };
}

export function dayLabel(time: string, reference: string): string {
  if (isSameDay(time, reference)) {
    return "Hoje";
  }
  const days = Math.round((Date.parse(time.slice(0, 10)) - Date.parse(reference.slice(0, 10))) / 86_400_000);
  return days === 1 ? "Amanhã" : weekday(time);
}

export function weekday(date: string): string {
  const name = new Date(`${date.slice(0, 10)}T12:00:00Z`).toLocaleDateString("pt-BR", {
    weekday: "short",
    timeZone: "UTC"
  });
  return name.charAt(0).toUpperCase() + name.slice(1).replace(".", "");
}

export function rainSentence(hours: HourForecast[], now: CurrentWeather): string {
  const reference = hours[0]!.time;
  const raining = now.code >= 51;
  if (raining) {
    const dry = hours.slice(1).find((hour) => hour.rainChance < 30 && hour.code < 51);
    return dry
      ? `Deve parar ${dayLabel(dry.time, reference).toLowerCase()} às ${hourOf(dry.time)}h.`
      : "Deve continuar nas próximas 24 h.";
  }
  const wet = hours.slice(1).find((hour) => hour.rainChance >= LIKELY);
  if (wet) {
    return `Chuva provável ${dayLabel(wet.time, reference).toLowerCase()} às ${hourOf(wet.time)}h.`;
  }
  const highest = Math.max(...hours.map((hour) => hour.rainChance));
  return highest < 20 ? "Sem chuva prevista em 24 h." : `Chance de chuva de até ${highest}% em 24 h.`;
}

const until = (hour: number) => (hour === 24 ? "à meia-noite" : `às ${hour}h`);

/** Em que horas do dia deve chover. Recebe só as horas daquele dia, em ordem. */
export function dayRainSentence(hours: HourForecast[]): string {
  const periods: Array<{ from: number; to: number; top: number }> = [];
  for (const { time, rainChance } of hours) {
    if (rainChance < NEARLY) continue;
    const hour = hourOf(time);
    const last = periods.at(-1);
    if (last?.to === hour) {
      last.to = hour + 1;
      last.top = Math.max(last.top, rainChance);
    } else {
      periods.push({ from: hour, to: hour + 1, top: rainChance });
    }
  }
  const spans = periods.filter(({ top }) => top >= LIKELY);

  if (spans.length === 0) {
    const top = hours.reduce((best, hour) => (hour.rainChance > best.rainChance ? hour : best), hours[0]!);
    return top.rainChance < 20
      ? "Sem chuva prevista."
      : `Chuva pouco provável. Maior chance às ${hourOf(top.time)}h, de ${top.rainChance}%.`;
  }
  if (spans.length === 1 && spans[0]!.to - spans[0]!.from === hours.length && hours.length > 1) {
    return hours.length === 24 ? "Chuva provável o dia todo." : "Chuva provável até o fim do dia.";
  }
  const [first, second] = spans.map(({ from, to }) => `das ${from}h ${until(to)}`);
  if (spans.length === 1) return `Chuva provável ${first}.`;
  return `Chuva provável ${first} e ${second}${spans.length > 2 ? ", e de novo mais tarde" : ""}.`;
}
