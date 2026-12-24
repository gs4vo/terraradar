import { Injectable } from "@nestjs/common";
import { CacheService } from "../../common/cache/cache.service";
import { Forecast } from "./forecast.types";
import { OpenMeteoProvider } from "./open-meteo.provider";

const FRESH_SECONDS = 10 * 60;
const STALE_SECONDS = 3 * 60 * 60;

@Injectable()
export class ForecastService {
  constructor(
    private readonly provider: OpenMeteoProvider,
    private readonly cache: CacheService
  ) {}

  getForecast(lat: number, lon: number): Promise<Forecast> {
    // Duas casas (cerca de 1 km): vizinhos dividem o cache e a posição exata nunca sai daqui.
    const latitude = Number(lat.toFixed(2));
    const longitude = Number(lon.toFixed(2));
    return this.cache.staleWhileRevalidate(
      `forecast:v2:${latitude}:${longitude}`,
      FRESH_SECONDS,
      STALE_SECONDS,
      () => this.provider.getForecast(latitude, longitude)
    );
  }
}
