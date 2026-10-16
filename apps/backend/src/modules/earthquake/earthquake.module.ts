import { Module } from "@nestjs/common";
import { EarthquakeController } from "./earthquake.controller";
import { EarthquakeService } from "./earthquake.service";
import { EARTHQUAKE_PROVIDER } from "./earthquake.types";
import { UsgsProvider } from "./usgs.provider";

@Module({
  controllers: [EarthquakeController],
  providers: [
    EarthquakeService,
    {
      provide: EARTHQUAKE_PROVIDER,
      useClass: UsgsProvider
    }
  ],
  exports: [EarthquakeService]
})
export class EarthquakeModule {}
