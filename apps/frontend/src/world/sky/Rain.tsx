import { ComponentProps } from "react";
import { alignForecast, hourOf, HOURS_SHOWN, rainSentence } from "../../lib/forecast";
import { City, Forecast } from "../../lib/types";
import { FilmControl, PanelHead, Scale } from "./parts";

/** As cores que o radar usa, da garoa ao temporal. */
const COLORS = "linear-gradient(90deg, #8fdcf5, #0a84c1, #00517f, #ffe000, #ff8a00, #e0201b)";
const WET = 30;

export function RainPanel({ city, forecast, forecastFailed, failed, ...film }: { city: City; forecast?: Forecast; forecastFailed: boolean; failed: boolean } & Omit<ComponentProps<typeof FilmControl>, "label" | "failed">) {
  const aligned = forecast && alignForecast(forecast);
  const hours = aligned?.hours.slice(0, HOURS_SHOWN) ?? [];
  const top = hours.reduce((best, hour) => (hour.rainChance > (best?.rainChance ?? -1) ? hour : best), hours[0]);
  return (
    <>
      <PanelHead kicker={`Chuva em ${city.name}`} title={aligned ? (aligned.now.code >= 51 ? "Está chovendo agora" : rainSentence(hours, aligned.now).replace(/\.$/, "")) : forecastFailed ? "Sem previsão agora" : "Buscando a previsão…"}>
        {aligned && (aligned.now.code >= 51 ? rainSentence(hours, aligned.now) : top && top.rainChance >= 20 && `A chance maior é de ${top.rainChance}%, às ${hourOf(top.time)}h`)}
      </PanelHead>
      <FilmControl {...film} failed={failed && "O radar não respondeu agora"} label="radar de chuva" />
      {hours.length > 0 && (
        <>
          <div className="rain-bars" role="img" aria-label={`Chance de chuva nas próximas 24 horas, de até ${top?.rainChance ?? 0}%`}>
            {hours.map(({ time, rainChance }) => (
              <i key={time} data-wet={rainChance >= WET || undefined} style={{ height: `${Math.max(6, rainChance)}%` }} />
            ))}
          </div>
          <p className="rain-hours">
            <span>Agora</span>
            {[6, 12, 18, 23].map((at) => hours[at] && <span key={at}>{hourOf(hours[at].time)}h</span>)}
          </p>
        </>
      )}
      <Scale colors={COLORS} labels={["Chuva fraca", "Muito forte"]} />
      <p className="note">
        Onde não há radar, o mapa fica vazio mesmo com chuva. Gotas e sóis no mapa são respostas de quem usa o app. Dados:{" "}
        <a href="https://www.rainviewer.com/">RainViewer</a> e <a href="https://open-meteo.com/">Open-Meteo</a>.
      </p>
    </>
  );
}
