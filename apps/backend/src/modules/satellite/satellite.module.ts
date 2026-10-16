import { Module } from "@nestjs/common";
import { IssProvider } from "./iss.provider";
import { SatelliteController } from "./satellite.controller";
import { SatelliteService, SATELLITE_PROVIDER } from "./satellite.service";

@Module({
  controllers: [SatelliteController],
  providers: [
    SatelliteService,
    {
      provide: SATELLITE_PROVIDER,
      useClass: IssProvider
    }
  ]
})
export class SatelliteModule {}
