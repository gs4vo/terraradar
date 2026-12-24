import { Module } from "@nestjs/common";
import { AlertsController } from "./alerts.controller";
import { AlertsService } from "./alerts.service";
import { InmetProvider } from "./inmet.provider";

@Module({
  controllers: [AlertsController],
  providers: [AlertsService, InmetProvider],
  exports: [AlertsService]
})
export class AlertsModule {}
