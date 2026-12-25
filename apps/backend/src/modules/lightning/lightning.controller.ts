import { Controller, Get, Header, Query } from "@nestjs/common";
import { LightningService } from "./lightning.service";

@Controller("lightning")
export class LightningController {
  constructor(private readonly lightning: LightningService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  getSince(@Query("since") since = "0") {
    return this.lightning.since(Number(since) || 0);
  }
}
