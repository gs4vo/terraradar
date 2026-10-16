import { Controller, Get, Query } from "@nestjs/common";
import { normalizeBBox } from "../../common/utils/bbox";
import { EventsQueryDto } from "../events/dto/events-query.dto";
import { EventsService } from "../events/events.service";

@Controller()
export class NaturalEventsController {
  constructor(private readonly events: EventsService) {}

  @Get("volcanoes")
  getVolcanoes(@Query() query: EventsQueryDto) {
    return this.events.getCategoryEvents("volcanoes", normalizeBBox(query), query.days, query.limit);
  }

  @Get("floods")
  getFloods(@Query() query: EventsQueryDto) {
    return this.events.getCategoryEvents("floods", normalizeBBox(query), query.days, query.limit);
  }
}
