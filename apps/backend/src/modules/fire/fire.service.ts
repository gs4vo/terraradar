import { Inject, Injectable } from "@nestjs/common";
import { CacheService } from "../../common/cache/cache.service";
import { bboxCacheKey, BoundingBox, normalizeBBox } from "../../common/utils/bbox";
import { FireDetection, FireProvider } from "./fire.types";

export const FIRE_PROVIDER = Symbol("FIRE_PROVIDER");

@Injectable()
export class FireService {
  constructor(
    @Inject(FIRE_PROVIDER) private readonly provider: FireProvider,
    private readonly cache: CacheService
  ) {}

  async getFires(bounds: BoundingBox): Promise<FireDetection[]> {
    const normalized = normalizeBBox(bounds);
    const key = bboxCacheKey("fires", normalized);
    return this.cache.remember(key, 180, () => this.provider.getFires(normalized));
  }
}
