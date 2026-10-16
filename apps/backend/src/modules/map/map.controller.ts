import { Controller, Get, Query } from "@nestjs/common";
import { MapContextQueryDto } from "./dto/map-context-query.dto";
import { MapService } from "./map.service";

@Controller("map")
export class MapController {
  constructor(private readonly map: MapService) {}

  @Get("context")
  getContext(@Query() query: MapContextQueryDto) {
    return this.map.getContext(query);
  }
}
