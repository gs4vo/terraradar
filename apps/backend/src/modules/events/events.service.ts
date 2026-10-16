import { Inject, Injectable } from "@nestjs/common";
import { CacheService } from "../../common/cache/cache.service";
import { bboxCacheKey, BoundingBox, normalizeBBox } from "../../common/utils/bbox";
import { EarthquakeService } from "../earthquake/earthquake.service";
import { EVENTS_PROVIDER, EventsProvider, GlobalEvent, NowEvent } from "./events.types";

@Injectable()
export class EventsService {
  constructor(
    @Inject(EVENTS_PROVIDER) private readonly provider: EventsProvider,
    private readonly cache: CacheService,
    private readonly earthquakes: EarthquakeService
  ) {}

  async getEvents(bbox: BoundingBox, days: number, limit: number): Promise<GlobalEvent[]> {
    const normalized = normalizeBBox(bbox);
    const key = `${bboxCacheKey("events", normalized)}:${days}:${limit}`;
    return this.cache.remember(key, 300, () =>
      this.provider.getEvents({
        bbox: normalized,
        days,
        limit
      })
    );
  }

  async getCategoryEvents(
    category: string,
    bbox: BoundingBox,
    days: number,
    limit: number
  ): Promise<GlobalEvent[]> {
    const normalized = normalizeBBox(bbox);
    const key = `${bboxCacheKey(`events-${category}`, normalized)}:${days}:${limit}`;
    return this.cache.remember(key, 300, () =>
      this.provider.getEvents({
        bbox: normalized,
        days,
        limit,
        category
      })
    );
  }

  async getNow(limit = 12): Promise<NowEvent[]> {
    const [eventsResult, earthquakesResult] = await Promise.allSettled([
      this.cache.remember("events:now:eonet", 300, () => this.provider.getOpenEvents(14, 40)),
      this.earthquakes.getGlobalRecent("5", "24h")
    ]);

    const eonetEvents =
      eventsResult.status === "fulfilled"
        ? eventsResult.value.map((event): NowEvent => ({
            id: event.id,
            layer: "globalEvents",
            title: event.title,
            subtitle: event.categories.join(", ") || undefined,
            source: event.source,
            occurredAt: event.occurredAt,
            latitude: event.latitude,
            longitude: event.longitude,
            severity: event.magnitudeValue
              ? `${event.magnitudeValue}${event.magnitudeUnit ? ` ${event.magnitudeUnit}` : ""}`
              : undefined
          }))
        : [];

    const earthquakeEvents =
      earthquakesResult.status === "fulfilled"
        ? earthquakesResult.value.map((quake): NowEvent => ({
            id: quake.id,
            layer: "earthquakes",
            title: `${typeof quake.magnitude === "number" ? `M${quake.magnitude.toFixed(1)} ` : ""}terremoto`,
            subtitle: quake.place,
            source: quake.source,
            occurredAt: quake.time,
            latitude: quake.latitude,
            longitude: quake.longitude,
            severity: typeof quake.magnitude === "number" ? `M${quake.magnitude.toFixed(1)}` : undefined
          }))
        : [];

    return [...earthquakeEvents, ...eonetEvents]
      .sort((a, b) => Date.parse(b.occurredAt ?? "") - Date.parse(a.occurredAt ?? ""))
      .slice(0, limit);
  }
}
