import { Injectable, NotFoundException } from "@nestjs/common";
import { CacheService } from "../../common/cache/cache.service";
import { distanceKm } from "../../common/geo/coast";
import { City } from "./cities.types";
import { GeocodingProvider } from "./geocoding.provider";

const WEEK = 7 * 86_400;
const SAME_CITY_KM = 40;

@Injectable()
export class CitiesService {
  constructor(
    private readonly provider: GeocodingProvider,
    private readonly cache: CacheService
  ) {}

  search(query: string): Promise<City[]> {
    const normalized = query.trim().replace(/\s+/g, " ").toLowerCase();
    return this.cache.staleWhileRevalidate(`cities:v2:${normalized}`, WEEK, 4 * WEEK, () =>
      this.provider.search(normalized)
    );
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
