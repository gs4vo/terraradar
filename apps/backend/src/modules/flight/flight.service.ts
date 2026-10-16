import { Inject, Injectable } from "@nestjs/common";
import { CacheService } from "../../common/cache/cache.service";
import { bboxCacheKey, BoundingBox, normalizeBBox } from "../../common/utils/bbox";
import { Aircraft, FlightProvider } from "./flight.types";

export const FLIGHT_PROVIDER = Symbol("FLIGHT_PROVIDER");

@Injectable()
export class FlightService {
  constructor(
    @Inject(FLIGHT_PROVIDER) private readonly provider: FlightProvider,
    private readonly cache: CacheService
  ) {}

  async getAircraft(bounds: BoundingBox): Promise<Aircraft[]> {
    const normalized = normalizeBBox(bounds);
    const key = bboxCacheKey("flights", normalized);
    return this.cache.remember(key, 30, () => this.provider.getAircraft(normalized));
  }
}
