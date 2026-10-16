import { Inject, Injectable } from "@nestjs/common";
import { CacheService } from "../../common/cache/cache.service";
import { BoundingBox, bboxCacheKey, normalizeBBox } from "../../common/utils/bbox";
import {
  EARTHQUAKE_PROVIDER,
  EarthquakeEvent,
  EarthquakeMagnitudeFilter,
  EarthquakePeriod,
  EarthquakeProvider
} from "./earthquake.types";

@Injectable()
export class EarthquakeService {
  constructor(
    @Inject(EARTHQUAKE_PROVIDER) private readonly provider: EarthquakeProvider,
    private readonly cache: CacheService
  ) {}

  async getEarthquakes(
    bbox: BoundingBox,
    magnitude: EarthquakeMagnitudeFilter,
    period: EarthquakePeriod
  ): Promise<EarthquakeEvent[]> {
    const normalized = normalizeBBox(bbox);
    const key = `${bboxCacheKey("earthquakes", normalized)}:${magnitude}:${period}`;
    return this.cache.remember(key, 120, () =>
      this.provider.getEarthquakes({
        bbox: normalized,
        magnitude,
        period
      })
    );
  }

  async getGlobalRecent(minMagnitude: EarthquakeMagnitudeFilter, period: EarthquakePeriod): Promise<EarthquakeEvent[]> {
    return this.getEarthquakes(
      {
        south: -90,
        north: 90,
        west: -180,
        east: 180
      },
      minMagnitude,
      period
    );
  }
}
