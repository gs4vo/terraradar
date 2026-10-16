import { Module } from "@nestjs/common";
import { TrafficController } from "./traffic.controller";
import { TrafficService, TRAFFIC_PROVIDER } from "./traffic.service";
import { HereTrafficProvider } from "./here-traffic.provider";

@Module({
  controllers: [TrafficController],
  providers: [
    TrafficService,
    {
      provide: TRAFFIC_PROVIDER,
      useClass: HereTrafficProvider
    }
  ]
})
export class TrafficModule {}
