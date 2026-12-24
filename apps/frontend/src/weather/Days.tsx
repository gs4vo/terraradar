import { dayLabel } from "../lib/forecast";
import { DayForecast } from "../lib/types";
import { WeatherIcon } from "./WeatherIcon";

export function Days({ days }: { days: DayForecast[] }) {
  const low = Math.min(...days.map((day) => day.min));
  const high = Math.max(...days.map((day) => day.max));
  const span = Math.max(1, high - low);

  return (
    <ul className="days">
      {days.map((day) => (
        <li key={day.date} className="day">
          <span>{dayLabel(day.date, days[0]!.date)}</span>
          <WeatherIcon code={day.code} />
          <small aria-label={`Chance de chuva: ${day.rainChance}%`}>{day.rainChance >= 10 ? `${day.rainChance}%` : ""}</small>
          <span aria-label={`Mínima ${Math.round(day.min)}°`}>{Math.round(day.min)}°</span>
          <span className="track" aria-hidden="true">
            <i style={{ left: `${((day.min - low) / span) * 100}%`, right: `${((high - day.max) / span) * 100}%` }} />
          </span>
          <span aria-label={`Máxima ${Math.round(day.max)}°`}>{Math.round(day.max)}°</span>
        </li>
      ))}
    </ul>
  );
}
