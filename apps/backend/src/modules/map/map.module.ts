import { Module } from "@nestjs/common";
import { AirQualityModule } from "../air-quality/air-quality.module";
import { CountryModule } from "../country/country.module";
import { EarthquakeModule } from "../earthquake/earthquake.module";
import { SearchModule } from "../search/search.module";
import { WeatherModule } from "../weather/weather.module";
import { MapController } from "./map.controller";
import { MapService } from "./map.service";

@Module({
  imports: [SearchModule, WeatherModule, CountryModule, EarthquakeModule, AirQualityModule],
  controllers: [MapController],
  providers: [MapService]
})
export class MapModule {}
