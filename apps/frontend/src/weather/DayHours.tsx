import { useLayoutEffect, useRef } from "react";
import { dayRainSentence, hourOf } from "../lib/forecast";
import { HourForecast } from "../lib/types";
import { WeatherIcon } from "./WeatherIcon";

const MORNING = 6;
const millimetres = (value: number) => value.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

/** As horas de um dia, de lado, com a chuva de cada uma. */
export function DayHours({ hours }: { hours: HourForecast[] }) {
  const listRef = useRef<HTMLOListElement>(null);

  // Abre já na primeira hora de chuva provável ou, sem chuva, no começo da manhã.
  useLayoutEffect(() => {
    const list = listRef.current!;
    const rainy = hours.findIndex((hour) => hour.rainChance >= 50);
    const start = rainy >= 0 ? rainy : hours.findIndex((hour) => hourOf(hour.time) >= MORNING);
    const target = list.children[Math.max(0, start - 1)] as HTMLElement | undefined;
    if (target) list.scrollLeft = target.offsetLeft;
    // Só ao abrir: uma atualização dos dados não pode tirar a lista do lugar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="day-hours">
      <p>{dayRainSentence(hours)}</p>
      <ol ref={listRef} tabIndex={0} aria-label="Previsão hora a hora">
        {hours.map((hour) => (
          <li key={hour.time}>
            <span>{hourOf(hour.time)}h</span>
            <WeatherIcon code={hour.code} isDay={hour.isDay} />
            <b>{Math.round(hour.temperature)}°</b>
            <span className="rain-bar" aria-hidden="true">
              <i style={{ height: `${hour.rainChance}%` }} />
            </span>
            <small aria-label={`Chance de chuva: ${hour.rainChance}%`}>{hour.rainChance}%</small>
            <small className="amount">{hour.rainMm >= 0.1 ? `${millimetres(hour.rainMm)} mm` : ""}</small>
          </li>
        ))}
      </ol>
    </div>
  );
}
