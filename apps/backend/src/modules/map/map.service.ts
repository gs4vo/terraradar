import { Injectable, Logger } from "@nestjs/common";
import { AirQualityService } from "../air-quality/air-quality.service";
import { CountryService } from "../country/country.service";
import { EarthquakeService } from "../earthquake/earthquake.service";
import { SearchService } from "../search/search.service";
import { WeatherService } from "../weather/weather.service";
import { MapContextQueryDto } from "./dto/map-context-query.dto";
import { MapContext } from "./map.types";

@Injectable()
export class MapService {
  private readonly logger = new Logger(MapService.name);

  constructor(
    private readonly search: SearchService,
    private readonly weather: WeatherService,
    private readonly countries: CountryService,
    private readonly earthquakes: EarthquakeService,
    private readonly airQuality: AirQualityService
  ) {}

  async getContext(query: MapContextQueryDto): Promise<MapContext> {
    const unavailable: string[] = [];
    const place = await this.search.reverse(query.lat, query.lon).catch((error: unknown) => {
      this.logProviderError("reverse geocoding", error);
      unavailable.push("Geocodificação reversa indisponível");
      return null;
    });

    const [weather, country, airQuality, nearbyEarthquakes] = await Promise.all([
      query.includeWeather
        ? this.weather.getCurrentWeather(query.lat, query.lon).catch((error: unknown) => {
            this.logProviderError("weather", error);
            unavailable.push("Clima temporariamente indisponível");
            return undefined;
          })
        : Promise.resolve(undefined),
      query.includeCountry && place?.countryCode
        ? this.countries.getByCode(place.countryCode).catch((error: unknown) => {
            this.logProviderError("country", error);
            unavailable.push("Informações do país temporariamente indisponíveis");
            return undefined;
          })
        : Promise.resolve(undefined),
      query.includeAirQuality
        ? this.airQuality.getAirQuality(query.lat, query.lon).catch((error: unknown) => {
            this.logProviderError("air quality", error);
            unavailable.push("Qualidade do ar temporariamente indisponível");
            return undefined;
          })
        : Promise.resolve(undefined),
      query.includeNearby
        ? this.earthquakes
            .getEarthquakes(
              {
                south: Math.max(-90, query.lat - 1),
                north: Math.min(90, query.lat + 1),
                west: Math.max(-180, query.lon - 1),
                east: Math.min(180, query.lon + 1)
              },
              "all",
              "24h"
            )
            .catch((error: unknown) => {
              this.logProviderError("nearby earthquakes", error);
              unavailable.push("Contagem de terremotos próximos indisponível");
              return [];
            })
        : Promise.resolve([])
    ]);

    return {
      latitude: query.lat,
      longitude: query.lon,
      fetchedAt: new Date().toISOString(),
      place,
      country,
      weather,
      airQuality,
      nearby: query.includeNearby
        ? {
            recentEarthquakes: nearbyEarthquakes.length
          }
        : undefined,
      unavailable
    };
  }

  private logProviderError(provider: string, error: unknown): void {
    const message = error instanceof Error ? error.message : "unknown error";
    this.logger.warn(`${provider} failed: ${message}`);
  }
}
