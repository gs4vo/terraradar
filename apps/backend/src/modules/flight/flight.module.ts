import { Module } from "@nestjs/common";
import { FlightController } from "./flight.controller";
import { FlightService, FLIGHT_PROVIDER } from "./flight.service";
import { OpenSkyProvider } from "./opensky.provider";

@Module({
  controllers: [FlightController],
  providers: [
    FlightService,
    {
      provide: FLIGHT_PROVIDER,
      useClass: OpenSkyProvider
    }
  ],
  exports: [FlightService]
})
export class FlightModule {}
