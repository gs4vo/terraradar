import { Controller, Get, Query } from "@nestjs/common";
import { normalizeBBox } from "../../common/utils/bbox";
import { EarthquakeQueryDto } from "./dto/earthquake-query.dto";
import { EarthquakeService } from "./earthquake.service";

@Controller("earthquakes")
export class EarthquakeController {
  constructor(private readonly earthquakes: EarthquakeService) {}

  @Get()
  getEarthquakes(@Query() query: EarthquakeQueryDto) {
    return this.earthquakes.getEarthquakes(normalizeBBox(query), query.magnitude, query.period);
  }
}
