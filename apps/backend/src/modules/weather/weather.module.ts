import { Module } from "@nestjs/common";
import { OpenMeteoProvider } from "./open-meteo.provider";
import { WeatherController } from "./weather.controller";
import { WeatherService } from "./weather.service";
import { WEATHER_PROVIDER } from "./weather.types";

@Module({
  controllers: [WeatherController],
  providers: [
    WeatherService,
    {
      provide: WEATHER_PROVIDER,
      useClass: OpenMeteoProvider
    }
  ],
  exports: [WeatherService]
})
export class WeatherModule {}
