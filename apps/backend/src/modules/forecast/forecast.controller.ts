import { Controller, Get, Header, Query } from "@nestjs/common";
import { CoordinatesQueryDto } from "../../common/dto/coordinates-query.dto";
import { ForecastService } from "./forecast.service";

@Controller("forecast")
export class ForecastController {
  constructor(private readonly forecast: ForecastService) {}

  @Get()
  @Header("Cache-Control", "public, max-age=120")
  getForecast(@Query() query: CoordinatesQueryDto) {
    return this.forecast.getForecast(query.lat, query.lon);
  }
}
