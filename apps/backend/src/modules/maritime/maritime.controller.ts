import { Controller, Get, Query } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { BBoxQueryDto } from "../../common/dto/bbox-query.dto";
import { ProviderStatus } from "../../common/types/provider-status";
import { MaritimeService } from "./maritime.service";
import { Vessel } from "./maritime.types";

@Controller("maritime")
export class MaritimeController {
  constructor(
    private readonly config: ConfigService,
    private readonly maritime: MaritimeService
  ) {}

  @Get()
  getVessels(@Query() query: BBoxQueryDto): Promise<Vessel[]> | ProviderStatus {
    const configured = Boolean(this.config.get<string>("AISSTREAM_API_KEY"));
    if (configured) {
      return this.maritime.getVessels(query);
    }

    return {
      available: false,
      configured,
      message: "A chave AISSTREAM_API_KEY é necessária para carregar embarcações.",
      requiredEnv: ["AISSTREAM_API_KEY"]
    };
  }
}
