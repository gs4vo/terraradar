import { Module } from "@nestjs/common";
import { EarthquakeModule } from "../earthquake/earthquake.module";
import { EonetProvider } from "./eonet.provider";
import { EventsController } from "./events.controller";
import { EventsService } from "./events.service";
import { EVENTS_PROVIDER } from "./events.types";

@Module({
  imports: [EarthquakeModule],
  controllers: [EventsController],
  providers: [
    EventsService,
    {
      provide: EVENTS_PROVIDER,
      useClass: EonetProvider
    }
  ],
  exports: [EventsService]
})
export class EventsModule {}
