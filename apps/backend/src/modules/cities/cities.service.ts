import { Injectable, NotFoundException } from "@nestjs/common";
import { CacheService } from "../../common/cache/cache.service";
import { distanceKm } from "../../common/geo/coast";
import { cityWeight, searchBrazil } from "./brazil";
import { City } from "./cities.types";
import { GeocodingProvider } from "./geocoding.provider";

const WEEK = 7 * 86_400;
const SAME_CITY_KM = 40;
const MAX_RESULTS = 8;

@Injectable()
export class CitiesService {
  constructor(
    private readonly provider: GeocodingProvider,
    private readonly cache: CacheService
  ) {}

  /** Os municípios brasileiros vêm da nossa lista; o resto do mundo, da fonte externa. */
  async search(query: string): Promise<City[]> {
    const normalized = query.trim().replace(/\s+/g, " ").toLowerCase();
    const brazilian = searchBrazil(normalized);
    const world = await this.cache
      .staleWhileRevalidate(`cities:v3:${normalized}`, WEEK, 4 * WEEK, () => this.provider.search(normalized))
      .catch((error: unknown) => {
        if (brazilian.length > 0) return [];
        throw error;
      });
    return mergeCities(brazilian, world, normalized);
  }

  reverse(lat: number, lon: number): Promise<City> {
    const latitude = Number(lat.toFixed(2));
    const longitude = Number(lon.toFixed(2));
    return this.cache.staleWhileRevalidate(`city-at:v1:${latitude}:${longitude}`, WEEK, 4 * WEEK, async () => {
      const place = await this.provider.reverse(latitude, longitude);
      if (!place) {
        throw new NotFoundException("Nenhuma cidade encontrada neste ponto");
      }

      // O cadastro de cidades traz a população, usada para escolher a paisagem.
      const known = await this.search(place.name).catch((): City[] => []);
      const match = known.find(
        (city) => distanceKm(latitude, longitude, city.latitude, city.longitude) <= SAME_CITY_KM
      );
      return {
        ...place,
        id: match?.id ?? `${latitude},${longitude}`,
        population: match?.population
      };
    });
  }
}

export function mergeCities(brazilian: City[], world: City[], query: string): City[] {
  const others = world.filter(
    (city) =>
      !brazilian.some(
        (known) =>
          known.id === city.id ||
          (known.name === city.name && distanceKm(known.latitude, known.longitude, city.latitude, city.longitude) < 25)
      )
  );
  // Com a sigla do estado no fim ("toledo pr"), a lista brasileira já veio na ordem certa.
  return [...brazilian, ...others]
    .map((city, index) => ({ city, index, weight: cityWeight(city, query) }))
    .sort((a, b) => b.weight - a.weight || a.index - b.index)
    .slice(0, MAX_RESULTS)
    .map(({ city }) => city);
}
