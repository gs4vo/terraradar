import { Module } from "@nestjs/common";
import { ForecastController } from "./forecast.controller";
import { ForecastService } from "./forecast.service";
import { OpenMeteoProvider } from "./open-meteo.provider";

@Module({
  controllers: [ForecastController],
  providers: [ForecastService, OpenMeteoProvider],
  exports: [ForecastService]
})
export class ForecastModule {}
