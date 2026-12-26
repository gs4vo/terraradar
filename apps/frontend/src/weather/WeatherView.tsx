import { useQuery } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { alignForecast } from "../lib/forecast";
import { prefersReducedMotion } from "../lib/math";
import { navigate, pathOf } from "../lib/router";
import { useCities } from "../lib/useCities";
import { useSlot } from "../lib/useSlot";
import { fetchAlerts } from "../lib/api";
import { Activities } from "./Activities";
import { Alerts } from "./Alerts";
import { CityDialog } from "./CityDialog";
import { Days } from "./Days";
import { forecastQuery } from "./forecastQuery";
import { Landscape, LandscapeHandle } from "./Landscape";
import { Notifications } from "./Notifications";
import { Today } from "./Today";
import { RainAsk } from "./RainAsk";
import { Scenery } from "./Scenery";
import { Tonight } from "./Tonight";
import { useScenery } from "./useScenery";

const QUARTER = 15 * 60_000;
const WAVE =
  "M0 70C70 10 130 10 200 60S330 120 400 70C470 10 530 10 600 60S730 120 800 70V270C730 330 670 330 600 280S470 220 400 270C330 330 270 330 200 280S70 220 0 270z";

const clock = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

export default function WeatherView({ hidden }: { hidden: boolean }) {
  const rootRef = useRef<HTMLElement>(null);
  const ambientRef = useRef<HTMLCanvasElement>(null);
  const landscapeRef = useRef<LandscapeHandle>(null);
  const { city, chooseCity, favourites, toggleFavourite } = useCities();
  const [choosing, setChoosing] = useState(false);
  const [framed, setFramed] = useState(false);
  const { scenery, change } = useScenery(city.id, framed);
  const slot = useSlot(QUARTER);
  const { data, isError, isFetching, refetch } = useQuery(forecastQuery(city));
  const forecast = useMemo(() => (data ? alignForecast(data, Math.max(slot, Date.parse(data.fetchedAt))) : null), [data, slot]);

  const alerts = useQuery({
    queryKey: ["alerts", city.latitude, city.longitude],
    queryFn: ({ signal }) => fetchAlerts(city, signal),
    // O INMET só cobre o Brasil.
    enabled: city.countryCode === undefined || city.countryCode === "BR",
    staleTime: 5 * 60_000,
    refetchInterval: 10 * 60_000
  });

  const showHour = (hour: number) => {
    landscapeRef.current?.goTo(hour);
    scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  };

  return (
    <main className={framed ? "weather framed" : "weather"} ref={rootRef} hidden={hidden}>
      {forecast && alerts.data && (
        <Alerts key={city.id} alerts={alerts.data.alerts} utcOffsetSeconds={forecast.utcOffsetSeconds} now={slot} />
      )}
      <Landscape
        ref={landscapeRef}
        city={city}
        forecast={forecast}
        status={isError && !isFetching ? "Sem previsão no momento" : "Olhando o céu…"}
        scenery={scenery}
        framed={framed}
        onLeaveFrame={() => setFramed(false)}
        onOpenCities={() => setChoosing(true)}
        rootRef={rootRef}
        ambientRef={ambientRef}
      />
      <div className="below">
        <div className="waves" aria-hidden="true">
          {[140, 470, 820, 1150, 1500].map((top, index) => (
            <svg
              key={top}
              style={{ top, animationDelay: `${-index * 13}s` }}
              viewBox="0 0 800 340"
              preserveAspectRatio="none"
            >
              <path d={WAVE} />
            </svg>
          ))}
        </div>
        <canvas className="ambient" ref={ambientRef} aria-hidden="true" />
        <div className="wrap">
          {isError && (
            <p className="notice" role="status">
              {forecast && data
                ? `Sem conexão com a previsão. Mostrando a de ${clock(data.fetchedAt)}.`
                : "Não foi possível buscar a previsão. Confira sua conexão."}
              <button type="button" onClick={() => void refetch()} disabled={isFetching}>
                {isFetching ? "Tentando…" : "Tentar de novo"}
              </button>
            </p>
          )}
          {forecast && (
            <div className="columns">
              <RainAsk key={city.id} city={city} />
              <section className="week">
                <h2>Próximos 7 dias</h2>
                <p>Toque em um dia para ver a chuva hora a hora.</p>
                <Days key={city.id} days={forecast.days} hours={forecast.hours} />
              </section>
              <section className="good-time">
                <h2>Boa hora para</h2>
                <p>Quanto mais alta a barra, melhor a hora. Toque para ver no céu.</p>
                <Activities hours={forecast.hours} onPick={showHour} />
              </section>
              <section>
                <h2>Hoje em detalhe</h2>
                <Today forecast={forecast} />
              </section>
              <Tonight city={city} forecast={forecast} now={slot} />
              <Scenery scenery={scenery} onChange={change} onFrame={() => setFramed(true)} />
              <Notifications city={city} />
            </div>
          )}
          <footer className="credits">
            {forecast && data && <p>Atualizado às {clock(data.fetchedAt)}. Horas no fuso de {city.name}.</p>}
            <p>
              Previsão: <a href="https://open-meteo.com/">Open-Meteo</a> (CC BY 4.0). Ar: Copernicus (CAMS). Estação Espacial: NASA. Avisos: INMET. Cidades: IBGE, GeoNames e OpenStreetMap.{" "}
              <a
                href={pathOf("privacidade")}
                onClick={(event) => {
                  event.preventDefault();
                  navigate("privacidade");
                }}
              >
                Privacidade
              </a>
            </p>
          </footer>
        </div>
      </div>
      {choosing && (
        <CityDialog
          city={city}
          favourites={favourites}
          onChoose={chooseCity}
          onToggleFavourite={toggleFavourite}
          onClose={() => setChoosing(false)}
        />
      )}
    </main>
  );
}
