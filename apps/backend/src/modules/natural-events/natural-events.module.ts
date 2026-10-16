import { Module } from "@nestjs/common";
import { EventsModule } from "../events/events.module";
import { NaturalEventsController } from "./natural-events.controller";

@Module({
  imports: [EventsModule],
  controllers: [NaturalEventsController]
})
export class NaturalEventsModule {}
