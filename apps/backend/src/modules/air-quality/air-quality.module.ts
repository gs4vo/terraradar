import { Module } from "@nestjs/common";
import { AirQualityController } from "./air-quality.controller";
import { AirQualityService } from "./air-quality.service";
import { AIR_QUALITY_PROVIDER } from "./air-quality.types";
import { OpenAqProvider } from "./openaq.provider";

@Module({
  controllers: [AirQualityController],
  providers: [
    AirQualityService,
    {
      provide: AIR_QUALITY_PROVIDER,
      useClass: OpenAqProvider
    }
  ],
  exports: [AirQualityService]
})
export class AirQualityModule {}
