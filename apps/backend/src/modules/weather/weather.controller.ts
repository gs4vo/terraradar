import { Controller, Get, Query } from "@nestjs/common";
import { CoordinatesQueryDto } from "../../common/dto/coordinates-query.dto";
import { WeatherService } from "./weather.service";

@Controller("weather")
export class WeatherController {
  constructor(private readonly weather: WeatherService) {}

  @Get()
  getCurrentWeather(@Query() query: CoordinatesQueryDto) {
    return this.weather.getCurrentWeather(query.lat, query.lon);
  }
}
