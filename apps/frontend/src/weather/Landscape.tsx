import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { dayLabel, HOURS_SHOWN, hourOf, rainSentence } from "../lib/forecast";
import { City, Forecast } from "../lib/types";
import { describe } from "../lib/weatherCode";
import { pickLandscape } from "../scene/landscapes";
import { skyAt } from "../scene/sky";
import { SkyScene } from "../scene/SkyScene";

interface Reading {
  hour: number;
  temperature: number;
  playing: boolean;
}

export interface LandscapeHandle {
  goTo: (hour: number) => void;
}

interface Props {
  city: City;
  forecast: Forecast | null;
  status: string;
  onOpenCities: () => void;
  rootRef: React.RefObject<HTMLElement | null>;
  ambientRef: React.RefObject<HTMLCanvasElement | null>;
}

/** O cabeçalho vivo: o céu arrastável e a leitura da hora escolhida. */
export const Landscape = forwardRef<LandscapeHandle, Props>(function Landscape(
  { city, forecast, status, onOpenCities, rootRef, ambientRef },
  handle
) {
  const skyRef = useRef<HTMLElement>(null);
  const artRef = useRef<SVGSVGElement>(null);
  const streetRef = useRef<HTMLCanvasElement>(null);
  const rainRef = useRef<HTMLCanvasElement>(null);
  const flashRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<SkyScene>(null);
  const forecastRef = useRef(forecast);
  const shownCity = useRef<string>(undefined);
  const [reading, setReading] = useState<Reading>({ hour: 0, temperature: 0, playing: false });
  const [touched, setTouched] = useState(false);

  const onChange = useCallback((time: number, playing: boolean) => {
    if (!forecastRef.current) return;
    const next = { hour: Math.round(time), temperature: Math.round(skyAt(forecastRef.current, time).temperature), playing };
    if (next.hour > 0) setTouched(true);
    // A cena avisa a cada quadro; o React só redesenha quando o texto muda.
    setReading((current) =>
      current.hour === next.hour && current.temperature === next.temperature && current.playing === next.playing
        ? current
        : next
    );
  }, []);

  useEffect(() => {
    const scene = new SkyScene(
      {
        root: rootRef.current!,
        sky: skyRef.current!,
        art: artRef.current!,
        street: streetRef.current!,
        rain: rainRef.current!,
        flash: flashRef.current!,
        ambient: ambientRef.current!
      },
      onChange
    );
    sceneRef.current = scene;
    shownCity.current = undefined;
    return () => scene.destroy();
  }, [onChange, rootRef, ambientRef]);

  useEffect(() => {
    forecastRef.current = forecast;
    if (!forecast) return;
    sceneRef.current?.setForecast(forecast, pickLandscape(city, forecast), city.countryCode === "BR", shownCity.current !== city.id);
    shownCity.current = city.id;
  }, [city, forecast]);

  useImperativeHandle(handle, () => ({ goTo: (hour) => sceneRef.current?.goTo(hour, 900) }), []);

  const hour = forecast?.hours[reading.hour];
  const isNow = reading.hour === 0;
  const when = !forecast || !hour || isNow ? "Agora" : `${dayLabel(hour.time, forecast.hours[0]!.time)}, ${hourOf(hour.time)}h`;
  const condition = forecast && hour ? describe(isNow ? forecast.now.code : hour.code).label : "";
  const sentence =
    forecast && hour
      ? isNow
        ? `Sensação de ${Math.round(forecast.now.feelsLike)}°. ${rainSentence(forecast.hours.slice(0, HOURS_SHOWN), forecast.now)}`
        : `Sensação de ${Math.round(hour.feelsLike)}°. Chance de chuva de ${hour.rainChance}%.`
      : "";

  return (
    <section className="sky" ref={skyRef} aria-label={`Tempo em ${city.name}`}>
      <svg ref={artRef} aria-hidden="true" />
      <canvas ref={streetRef} aria-hidden="true" />
      <canvas ref={rainRef} aria-hidden="true" />
      <div className="flash" ref={flashRef} />
      <input
        type="range"
        className="hour-range"
        min={0}
        max={HOURS_SHOWN - 1}
        step={1}
        value={reading.hour}
        disabled={!forecast}
        onChange={(event) => sceneRef.current?.goTo(Number(event.target.value), 250)}
        aria-label="Hora da previsão"
        aria-valuetext={`${when}, ${reading.temperature}°, ${condition}`}
      />
      <div className="wrap">
        <div className="sky-bar">
          <h1>
            <button type="button" className="city-button" onClick={onOpenCities} aria-haspopup="dialog">
              {city.here && (
                <svg width="17" height="17" viewBox="0 0 24 24" role="img" aria-label="Sua localização">
                  <path d="M21 3L3 10.5l7.5 3L13.5 21z" fill="currentColor" />
                </svg>
              )}
              <span>{city.name}</span>
              <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
                <path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
            </button>
          </h1>
          {forecast && (
            <button type="button" className="play-button" onClick={() => sceneRef.current?.togglePlay()}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d={reading.playing ? "M4 2h3v12H4zM9 2h3v12H9z" : "M4 2l10 6-10 6z"} fill="currentColor" />
              </svg>
              {reading.playing ? "Pausar" : "Passar o dia"}
            </button>
          )}
        </div>
        {forecast ? (
          <>
            <p className="when">{when}</p>
            <p className="temperature">{isNow ? Math.round(forecast.now.temperature) : reading.temperature}°</p>
            <p className="condition">{condition}</p>
            <p className="sentence">{sentence}</p>
            {!touched && <p className="hint">Arraste o céu para os lados</p>}
          </>
        ) : (
          <p className="condition loading" role="status">
            {status}
          </p>
        )}
      </div>
    </section>
  );
});
