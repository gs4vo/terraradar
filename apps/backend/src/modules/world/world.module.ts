import { Module } from "@nestjs/common";
import { AlertsModule } from "../alerts/alerts.module";
import { AtlasService } from "./atlas.service";
import { EonetProvider } from "./eonet.provider";
import { GdacsProvider } from "./gdacs.provider";
import { ShapesService } from "./shapes.service";
import { SkyService } from "./sky.service";
import { TsunamiProvider } from "./tsunami.provider";
import { UsgsProvider } from "./usgs.provider";
import { WorldController } from "./world.controller";
import { WorldService } from "./world.service";

@Module({
  imports: [AlertsModule],
  controllers: [WorldController],
  providers: [AtlasService, ShapesService, WorldService, SkyService, UsgsProvider, EonetProvider, GdacsProvider, TsunamiProvider],
  exports: [WorldService]
})
export class WorldModule {}
