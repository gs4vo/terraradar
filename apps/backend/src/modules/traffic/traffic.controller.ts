import { Controller, Get, Query } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { BBoxQueryDto } from "../../common/dto/bbox-query.dto";
import { ProviderStatus } from "../../common/types/provider-status";
import { TrafficService } from "./traffic.service";
import { TrafficFlow } from "./traffic.types";

@Controller("traffic")
export class TrafficController {
  constructor(
    private readonly config: ConfigService,
    private readonly traffic: TrafficService
  ) {}

  @Get()
  getTraffic(@Query() query: BBoxQueryDto): Promise<TrafficFlow[]> | ProviderStatus {
    const configured = Boolean(this.config.get<string>("HERE_API_KEY"));
    if (configured) {
      return this.traffic.getTraffic(query);
    }

    return {
      available: false,
      configured,
      message: "A chave HERE_API_KEY é necessária para carregar o trânsito.",
      requiredEnv: ["HERE_API_KEY"]
    };
  }
}
