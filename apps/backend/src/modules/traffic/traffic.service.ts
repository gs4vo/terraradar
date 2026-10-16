import { Inject, Injectable } from "@nestjs/common";
import { CacheService } from "../../common/cache/cache.service";
import { bboxCacheKey, BoundingBox, normalizeBBox } from "../../common/utils/bbox";
import { TrafficFlow, TrafficProvider } from "./traffic.types";

export const TRAFFIC_PROVIDER = Symbol("TRAFFIC_PROVIDER");

@Injectable()
export class TrafficService {
  constructor(
    @Inject(TRAFFIC_PROVIDER) private readonly provider: TrafficProvider,
    private readonly cache: CacheService
  ) {}

  async getTraffic(bounds: BoundingBox): Promise<TrafficFlow[]> {
    const normalized = normalizeBBox(bounds);
    const key = bboxCacheKey("traffic", normalized);
    return this.cache.remember(key, 45, () => this.provider.getTrafficFlow(normalized));
  }
}
