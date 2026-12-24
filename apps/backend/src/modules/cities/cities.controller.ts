import { Controller, Get, Header, Query } from "@nestjs/common";
import { CoordinatesQueryDto } from "../../common/dto/coordinates-query.dto";
import { CitiesService } from "./cities.service";
import { SearchQueryDto } from "./search-query.dto";

@Controller("cities")
export class CitiesController {
  constructor(private readonly cities: CitiesService) {}

  @Get("search")
  @Header("Cache-Control", "public, max-age=86400")
  search(@Query() query: SearchQueryDto) {
    return this.cities.search(query.q);
  }

  @Get("reverse")
  reverse(@Query() query: CoordinatesQueryDto) {
    return this.cities.reverse(query.lat, query.lon);
  }
}
