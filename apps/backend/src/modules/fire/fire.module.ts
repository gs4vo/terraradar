import { Module } from "@nestjs/common";
import { FireController } from "./fire.controller";
import { FireService, FIRE_PROVIDER } from "./fire.service";
import { NasaFirmsProvider } from "./nasa-firms.provider";

@Module({
  controllers: [FireController],
  providers: [
    FireService,
    {
      provide: FIRE_PROVIDER,
      useClass: NasaFirmsProvider
    }
  ]
})
export class FireModule {}
