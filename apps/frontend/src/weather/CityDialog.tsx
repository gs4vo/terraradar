import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { searchCities } from "../lib/api";
import { cityDetail, isSameCity, SUGGESTED } from "../lib/cities";
import { alignForecast } from "../lib/forecast";
import { City } from "../lib/types";
import { locate } from "../lib/useCities";
import { forecastQuery } from "./forecastQuery";
import { WeatherIcon } from "./WeatherIcon";

interface Props {
  city: City;
  favourites: City[];
  onChoose: (city: City) => void;
  onToggleFavourite: (city: City) => void;
  onClose: () => void;
}

export function CityDialog({ city, favourites, onChoose, onToggleFavourite, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const [locating, setLocating] = useState(false);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);

  const searching = text.trim().length >= 2;
  const search = useQuery({
    queryKey: ["cities", query.toLowerCase()],
    queryFn: ({ signal }) => searchCities(query, signal),
    enabled: query.length >= 2,
    placeholderData: keepPreviousData,
    staleTime: Infinity
  });

  const choose = (next: City) => {
    onChoose(next);
    onClose();
  };

  const goToMyLocation = async () => {
    setLocating(true);
    setProblem("");
    try {
      choose(await locate());
    } catch (error) {
      setProblem((error as Error).message);
      setLocating(false);
    }
  };

  const suggestions = SUGGESTED.filter((item) => !favourites.some((favourite) => isSameCity(favourite, item)));
  const row = (item: City, extra?: React.ReactNode) => (
    <CityRow
      key={item.id}
      city={item}
      current={isSameCity(item, city)}
      favourite={favourites.some((favourite) => isSameCity(favourite, item))}
      onChoose={() => choose(item)}
      onToggleFavourite={() => onToggleFavourite(item)}
    >
      {extra}
    </CityRow>
  );

  return (
    <dialog
      ref={dialogRef}
      className="city-dialog"
      aria-labelledby="city-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === dialogRef.current && onClose()}
    >
      <div className="city-dialog-content">
        <header>
          <h2 id="city-dialog-title">Escolha a cidade</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Fechar">
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </button>
        </header>
        <input
          type="search"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Buscar cidade no mundo todo"
          aria-label="Buscar cidade"
          autoComplete="off"
          enterKeyHint="search"
          maxLength={80}
        />
        <div className="city-dialog-scroll">
          {searching ? (
            <div aria-live="polite">
              {search.data && search.data.length > 0 && <ul>{search.data.map((item) => row(item))}</ul>}
              {search.isError && <p>A busca falhou. Confira sua conexão e tente de novo.</p>}
              {search.data?.length === 0 && !search.isFetching && query === text.trim() && (
                <p>Nenhuma cidade com esse nome.</p>
              )}
              {!search.data && !search.isError && <p>Buscando…</p>}
            </div>
          ) : (
            <>
              <button type="button" className="locate-button" onClick={() => void goToMyLocation()} disabled={locating}>
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M21 3L3 10.5l7.5 3L13.5 21z" fill="currentColor" />
                </svg>
                {locating ? "Procurando você…" : "Usar minha localização"}
              </button>
              {problem && <p role="alert">{problem}</p>}
              {favourites.length > 0 && <Favourites cities={favourites} row={row} />}
              <h3>Capitais</h3>
              <ul>{suggestions.map((item) => row(item))}</ul>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}

function Favourites({ cities, row }: { cities: City[]; row: (city: City, extra: React.ReactNode) => React.ReactNode }) {
  const forecasts = useQueries({ queries: cities.map((city) => forecastQuery(city)) });
  return (
    <>
      <h3>Favoritas</h3>
      <ul>
        {cities.map((city, index) => {
          const data = forecasts[index]?.data;
          const now = data && alignForecast(data)?.now;
          return row(
            city,
            now && (
              <span className="city-now">
                <WeatherIcon code={now.code} isDay={now.isDay} />
                {Math.round(now.temperature)}°
              </span>
            )
          );
        })}
      </ul>
    </>
  );
}

interface RowProps {
  city: City;
  current: boolean;
  favourite: boolean;
  onChoose: () => void;
  onToggleFavourite: () => void;
  children?: React.ReactNode;
}

function CityRow({ city, current, favourite, onChoose, onToggleFavourite, children }: RowProps) {
  return (
    <li className="city-row">
      <button type="button" className="city-choice" onClick={onChoose} aria-current={current || undefined}>
        <span>
          <b>{city.name}</b>
          <small>{cityDetail(city)}</small>
        </span>
        {children}
      </button>
      <button
        type="button"
        className="icon-button star"
        onClick={onToggleFavourite}
        aria-pressed={favourite}
        aria-label={`Favoritar ${city.name}`}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </li>
  );
}
