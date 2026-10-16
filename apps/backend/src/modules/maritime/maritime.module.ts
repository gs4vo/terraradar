import { Module } from "@nestjs/common";
import { MaritimeController } from "./maritime.controller";
import { AisStreamProvider } from "./aisstream.provider";
import { MaritimeService, MARITIME_PROVIDER } from "./maritime.service";

@Module({
  controllers: [MaritimeController],
  providers: [
    MaritimeService,
    {
      provide: MARITIME_PROVIDER,
      useClass: AisStreamProvider
    }
  ]
})
export class MaritimeModule {}
