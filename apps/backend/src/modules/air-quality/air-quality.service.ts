import { Inject, Injectable } from "@nestjs/common";
import { CacheService } from "../../common/cache/cache.service";
import { AIR_QUALITY_PROVIDER, AirQualityProvider, AirQualityReading } from "./air-quality.types";

@Injectable()
export class AirQualityService {
  constructor(
    @Inject(AIR_QUALITY_PROVIDER) private readonly provider: AirQualityProvider,
    private readonly cache: CacheService
  ) {}

  async getAirQuality(lat: number, lon: number): Promise<AirQualityReading> {
    const key = `air-quality:${lat.toFixed(3)}:${lon.toFixed(3)}`;
    return this.cache.remember(key, 900, () => this.provider.getAirQuality(lat, lon));
  }
}
