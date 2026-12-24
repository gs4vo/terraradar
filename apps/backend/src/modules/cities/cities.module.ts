import { Module } from "@nestjs/common";
import { CitiesController } from "./cities.controller";
import { CitiesService } from "./cities.service";
import { GeocodingProvider } from "./geocoding.provider";

@Module({
  controllers: [CitiesController],
  providers: [CitiesService, GeocodingProvider]
})
export class CitiesModule {}
