import { Inject, Injectable } from "@nestjs/common";
import { CacheService } from "../../common/cache/cache.service";
import { bboxCacheKey, BoundingBox, normalizeBBox } from "../../common/utils/bbox";
import { MaritimeProvider, Vessel } from "./maritime.types";

export const MARITIME_PROVIDER = Symbol("MARITIME_PROVIDER");

@Injectable()
export class MaritimeService {
  constructor(
    @Inject(MARITIME_PROVIDER) private readonly provider: MaritimeProvider,
    private readonly cache: CacheService
  ) {}

  async getVessels(bounds: BoundingBox): Promise<Vessel[]> {
    const normalized = normalizeBBox(bounds);
    const key = bboxCacheKey("maritime", normalized);
    return this.cache.remember(key, 30, () => this.provider.getVessels(normalized));
  }
}
