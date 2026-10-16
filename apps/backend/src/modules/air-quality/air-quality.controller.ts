import { Controller, Get, Query } from "@nestjs/common";
import { CoordinatesQueryDto } from "../../common/dto/coordinates-query.dto";
import { AirQualityService } from "./air-quality.service";
import { AirQualityReading } from "./air-quality.types";

@Controller("air-quality")
export class AirQualityController {
  constructor(private readonly airQuality: AirQualityService) {}

  @Get()
  getAirQuality(@Query() query: CoordinatesQueryDto): Promise<AirQualityReading> {
    return this.airQuality.getAirQuality(query.lat, query.lon);
  }
}
