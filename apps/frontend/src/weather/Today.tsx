import { Forecast } from "../lib/types";

function uvLabel(uv: number): string {
  if (uv < 3) return "baixo";
  if (uv < 6) return "moderado";
  if (uv < 8) return "alto";
  return uv < 11 ? "muito alto" : "extremo";
}

const decimal = (value: number) => value.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

export function Today({ forecast: { now, days } }: { forecast: Forecast }) {
  const today = days[0]!;
  const facts: Array<[label: string, value: string, note?: string]> = [
    ["Vento", `${Math.round(now.windKmh)} km/h`],
    ["Umidade", `${Math.round(now.humidity)}%`],
    ["UV máximo", String(Math.round(today.uvMax)), uvLabel(today.uvMax)],
    ["Chuva no dia", `${decimal(today.rainMm)} mm`, `chance de ${today.rainChance}%`],
    ...((today.sunrise && today.sunset
      ? [
          ["Nascer do sol", today.sunrise],
          ["Pôr do sol", today.sunset]
        ]
      : [["Sol", now.isDay ? "não se põe hoje" : "não nasce hoje"]]) as Array<[string, string]>)
  ];
  return (
    <dl className="facts">
      {facts.map(([label, value, note]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>
            {value}
            {note && <small>{note}</small>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
