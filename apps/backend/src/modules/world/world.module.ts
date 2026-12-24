import { Module } from "@nestjs/common";
import { EonetProvider } from "./eonet.provider";
import { UsgsProvider } from "./usgs.provider";
import { WorldController } from "./world.controller";
import { WorldService } from "./world.service";

@Module({
  controllers: [WorldController],
  providers: [WorldService, UsgsProvider, EonetProvider]
})
export class WorldModule {}
