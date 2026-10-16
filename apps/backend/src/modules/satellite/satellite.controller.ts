import { Controller, Get, Query } from "@nestjs/common";
import { SatelliteService } from "./satellite.service";
import { SatellitePosition } from "./satellite.types";

@Controller("satellites")
export class SatelliteController {
  constructor(private readonly satellites: SatelliteService) {}

  @Get()
  getSatellites(@Query("category") category = "iss"): Promise<SatellitePosition[]> {
    return this.satellites.getPositions(category);
  }
}
