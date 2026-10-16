import { Inject, Injectable } from "@nestjs/common";
import { CacheService } from "../../common/cache/cache.service";
import { SatellitePosition, SatelliteProvider } from "./satellite.types";

export const SATELLITE_PROVIDER = Symbol("SATELLITE_PROVIDER");

@Injectable()
export class SatelliteService {
  constructor(
    @Inject(SATELLITE_PROVIDER) private readonly provider: SatelliteProvider,
    private readonly cache: CacheService
  ) {}

  async getPositions(category: string): Promise<SatellitePosition[]> {
    return this.cache.remember(`satellites:${category}`, 20, () => this.provider.getPositions(category));
  }
}
