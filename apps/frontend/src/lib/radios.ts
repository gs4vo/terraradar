import { kmBetween } from "./nearby";
import { Place } from "./sphere";

export interface RadioStation {
  id: string;
  name: string;
  state?: string;
  country: string;
  latitude: number;
  longitude: number;
  stream: string;
}

const countries = new Intl.DisplayNames("pt-BR", { type: "region", fallback: "code" });

export function placeOf({ state, country }: RadioStation): string {
  const name = /^[A-Z]{2}$/.test(country) ? countries.of(country) : country;
  return [state, name].filter(Boolean).join(", ");
}

/** As mais próximas de um lugar, sem ela mesma. */
export const closest = (stations: RadioStation[], place: Place & { id?: string }, count: number) =>
  stations
    .filter(({ id }) => id !== place.id)
    .map((station) => ({ station, km: kmBetween(place, station) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, count)
    .map(({ station }) => station);

/** Uma rádio da região: a mais ouvida até 150 km, porque a lista vem nessa ordem. */
export const localRadio = (stations: RadioStation[], place: Place) => stations.find((station) => kmBetween(place, station) <= 150);

/** A mais ouvida de cada país. */
export const onePerCountry = (stations: RadioStation[]) => {
  const seen = new Set<string>();
  return stations.filter(({ country }) => !seen.has(country) && seen.add(country));
};

/** Sorteia primeiro o país: senão quase sempre sairiam os Estados Unidos. */
export function surpriseRadio(stations: RadioStation[], current?: string, random = Math.random): RadioStation | undefined {
  const all = stations.filter(({ id }) => id !== current);
  const names = [...new Set(all.map(({ country }) => country))];
  const country = names[Math.floor(random() * names.length)];
  const options = all.filter((station) => station.country === country).slice(0, 5);
  return options[Math.floor(random() * options.length)];
}
