import { Controller, Get, Query } from "@nestjs/common";
import { CoordinatesQueryDto } from "../../common/dto/coordinates-query.dto";
import { AlertsService } from "./alerts.service";

@Controller("alerts")
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  @Get()
  at(@Query() query: CoordinatesQueryDto) {
    return this.alerts.at(query.lat, query.lon);
  }
}
