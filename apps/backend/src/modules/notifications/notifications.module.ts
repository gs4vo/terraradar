import { Module } from "@nestjs/common";
import { AlertsModule } from "../alerts/alerts.module";
import { ForecastModule } from "../forecast/forecast.module";
import { WorldModule } from "../world/world.module";
import { NotificationsController } from "./notifications.controller";
import { NotificationsService } from "./notifications.service";
import { SubscriptionsStore } from "./subscriptions.store";

@Module({
  imports: [AlertsModule, ForecastModule, WorldModule],
  controllers: [NotificationsController],
  providers: [NotificationsService, SubscriptionsStore]
})
export class NotificationsModule {}
