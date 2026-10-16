import { Inject, Injectable } from "@nestjs/common";
import { CacheService } from "../../common/cache/cache.service";
import { WeatherConditions, WeatherProvider, WEATHER_PROVIDER } from "./weather.types";

@Injectable()
export class WeatherService {
  constructor(
    @Inject(WEATHER_PROVIDER) private readonly provider: WeatherProvider,
    private readonly cache: CacheService
  ) {}

  async getCurrentWeather(lat: number, lon: number): Promise<WeatherConditions> {
    const key = `weather:${lat.toFixed(3)}:${lon.toFixed(3)}`;
    return this.cache.remember(key, 600, () => this.provider.getCurrentWeather(lat, lon));
  }
}
