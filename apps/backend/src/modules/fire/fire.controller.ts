import { Controller, Get, Query } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { BBoxQueryDto } from "../../common/dto/bbox-query.dto";
import { ProviderStatus } from "../../common/types/provider-status";
import { FireService } from "./fire.service";
import { FireDetection } from "./fire.types";

@Controller("fires")
export class FireController {
  constructor(
    private readonly config: ConfigService,
    private readonly fires: FireService
  ) {}

  @Get()
  getFires(@Query() query: BBoxQueryDto): Promise<FireDetection[]> | ProviderStatus {
    const configured = Boolean(this.config.get<string>("NASA_FIRMS_API_KEY"));
    if (configured) {
      return this.fires.getFires(query);
    }

    return {
      available: false,
      configured,
      message: "A chave da API NASA FIRMS é necessária para carregar detecções de incêndios.",
      requiredEnv: ["NASA_FIRMS_API_KEY"]
    };
  }
}
