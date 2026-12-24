import { useState } from "react";
import { dayLabel, isSameDay } from "../lib/forecast";
import { DayForecast, HourForecast } from "../lib/types";
import { DayHours } from "./DayHours";
import { WeatherIcon } from "./WeatherIcon";

export function Days({ days, hours }: { days: DayForecast[]; hours: HourForecast[] }) {
  const [open, setOpen] = useState<string>();
  const low = Math.min(...days.map((day) => day.min));
  const high = Math.max(...days.map((day) => day.max));
  const span = Math.max(1, high - low);

  return (
    <ul className="days">
      {days.map((day) => {
        const dayHours = hours.filter((hour) => isSameDay(hour.time, day.date));
        const expanded = open === day.date && dayHours.length > 0;
        return (
          <li key={day.date}>
            <button
              type="button"
              className="day"
              aria-expanded={expanded}
              disabled={dayHours.length === 0}
              onClick={() => setOpen(expanded ? undefined : day.date)}
            >
              <span>{dayLabel(day.date, days[0]!.date)}</span>
              <WeatherIcon code={day.code} />
              <small aria-label={`Chance de chuva: ${day.rainChance}%`}>
                {day.rainChance >= 10 ? `${day.rainChance}%` : ""}
              </small>
              <span aria-label={`Mínima ${Math.round(day.min)}°`}>{Math.round(day.min)}°</span>
              <span className="track" aria-hidden="true">
                <i style={{ left: `${((day.min - low) / span) * 100}%`, right: `${((high - day.max) / span) * 100}%` }} />
              </span>
              <span aria-label={`Máxima ${Math.round(day.max)}°`}>{Math.round(day.max)}°</span>
              <svg className="chevron" viewBox="0 0 20 20" aria-hidden="true">
                <path d="M5 8l5 5 5-5" />
              </svg>
            </button>
            {expanded && <DayHours hours={dayHours} />}
          </li>
        );
      })}
    </ul>
  );
}
