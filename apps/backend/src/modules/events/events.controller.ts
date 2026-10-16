import { Controller, Get, Query } from "@nestjs/common";
import { normalizeBBox } from "../../common/utils/bbox";
import { EventsQueryDto } from "./dto/events-query.dto";
import { EventsService } from "./events.service";

@Controller("events")
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Get()
  getEvents(@Query() query: EventsQueryDto) {
    return this.events.getEvents(normalizeBBox(query), query.days, query.limit);
  }

  @Get("now")
  getNow() {
    return this.events.getNow();
  }
}
