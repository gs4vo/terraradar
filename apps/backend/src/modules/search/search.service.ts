import { Inject, Injectable } from "@nestjs/common";
import { CacheService } from "../../common/cache/cache.service";
import { GEOCODING_PROVIDER, GeocodingProvider, PlaceSearchResult, ReverseGeocodeResult } from "./search.types";

@Injectable()
export class SearchService {
  constructor(
    @Inject(GEOCODING_PROVIDER) private readonly provider: GeocodingProvider,
    private readonly cache: CacheService
  ) {}

  async search(query: string): Promise<PlaceSearchResult[]> {
    const normalized = query.trim().replace(/\s+/g, " ");
    const key = `search:${normalized.toLowerCase()}`;
    return this.cache.remember(key, 86_400, () => this.provider.search(normalized));
  }

  async reverse(lat: number, lon: number): Promise<ReverseGeocodeResult | null> {
    const key = `reverse:${lat.toFixed(4)}:${lon.toFixed(4)}`;
    return this.cache.remember(key, 86_400, () => this.provider.reverse(lat, lon));
  }
}
