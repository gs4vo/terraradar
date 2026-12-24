import { queryOptions } from "@tanstack/react-query";
import { fetchForecast, roundCoordinate } from "../lib/api";
import { readStored, writeStored } from "../lib/storage";
import { City, Forecast } from "../lib/types";

const TEN_MINUTES = 10 * 60_000;
const KEPT = 8;

type Kept = Array<[key: string, forecast: Forecast]>;

const keyOf = (city: City) => `${roundCoordinate(city.latitude)},${roundCoordinate(city.longitude)}`;

function remembered(): Kept {
  const stored = readStored<unknown>("forecasts");
  return Array.isArray(stored) ? (stored as Kept) : [];
}

/** A última previsão de cada cidade fica no aparelho: o app abre com ela e atualiza por trás. */
export function forecastQuery(city: City) {
  const key = keyOf(city);
  const last = () => remembered().find(([other]) => other === key)?.[1];
  return queryOptions({
    queryKey: ["forecast", key],
    queryFn: async ({ signal }) => {
      const forecast = await fetchForecast(city, signal);
      writeStored("forecasts", [[key, forecast], ...remembered().filter(([other]) => other !== key)].slice(0, KEPT));
      return forecast;
    },
    initialData: last,
    initialDataUpdatedAt: () => Date.parse(last()?.fetchedAt ?? "") || 0,
    staleTime: TEN_MINUTES,
    refetchInterval: TEN_MINUTES
  });
}
