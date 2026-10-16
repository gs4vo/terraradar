import { Inject, Injectable } from "@nestjs/common";
import { CacheService } from "../../common/cache/cache.service";
import { CountryInfo, CountryProvider, COUNTRY_PROVIDER } from "./country.types";

@Injectable()
export class CountryService {
  constructor(
    @Inject(COUNTRY_PROVIDER) private readonly provider: CountryProvider,
    private readonly cache: CacheService
  ) {}

  async getByCode(code: string): Promise<CountryInfo> {
    const normalizedCode = code.trim().toUpperCase();
    const key = `country:${normalizedCode}`;
    return this.cache.remember(key, 86_400, () => this.provider.getByCode(normalizedCode));
  }
}
