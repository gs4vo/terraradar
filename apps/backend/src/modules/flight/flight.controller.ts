import { Controller, Get, Query } from "@nestjs/common";
import { BBoxQueryDto } from "../../common/dto/bbox-query.dto";
import { Aircraft } from "./flight.types";
import { FlightService } from "./flight.service";

@Controller("flights")
export class FlightController {
  constructor(private readonly flights: FlightService) {}

  @Get()
  getFlights(@Query() query: BBoxQueryDto): Promise<Aircraft[]> {
    return this.flights.getAircraft(query);
  }
}
