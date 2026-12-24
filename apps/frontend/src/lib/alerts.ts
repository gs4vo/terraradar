import { dayLabel } from "./forecast";
import { AlertLevel, WeatherAlert } from "./types";

type Period = Pick<WeatherAlert, "starts" | "ends">;

/** Os nomes dos graus são os do INMET. */
export const LEVEL_NAMES: Record<AlertLevel, string> = { 1: "Perigo potencial", 2: "Perigo", 3: "Grande perigo" };

export const hasStarted = (alert: Pick<WeatherAlert, "starts">, now: number) => Date.parse(alert.starts) <= now;

/** "hoje, 23h59", no relógio da cidade. */
function moment(iso: string, now: number, utcOffsetSeconds: number): string {
  const local = (time: number) => new Date(time + utcOffsetSeconds * 1000).toISOString();
  const time = local(Date.parse(iso));
  const minutes = time.slice(14, 16);
  const day = dayLabel(time, local(now)).toLowerCase();
  return `${day}, ${Number(time.slice(11, 13))}h${minutes === "00" ? "" : minutes}`;
}

export function alertPeriod(alert: Period, now: number, utcOffsetSeconds: number): string {
  const until = `até ${moment(alert.ends, now, utcOffsetSeconds)}`;
  return hasStarted(alert, now) ? until : `de ${moment(alert.starts, now, utcOffsetSeconds)} ${until}`;
}
