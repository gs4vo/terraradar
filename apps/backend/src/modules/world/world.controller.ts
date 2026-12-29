import { Controller, Get, Header, Query } from "@nestjs/common";
import { CoordinatesQueryDto } from "../../common/dto/coordinates-query.dto";
import { AtlasService } from "./atlas.service";
import { ShapesService } from "./shapes.service";
import { SkyService } from "./sky.service";
import { WorldService } from "./world.service";

@Controller("world")
export class WorldController {
  constructor(
    private readonly world: WorldService,
    private readonly sky: SkyService,
    private readonly shapes: ShapesService,
    private readonly atlas: AtlasService
  ) {}

  @Get()
  @Header("Cache-Control", "public, max-age=60")
  getSnapshot() {
    return this.world.getSnapshot();
  }

  @Get("satellite")
  @Header("Cache-Control", "public, max-age=120")
  getSatellite() {
    return this.sky.getSatellite();
  }

  @Get("shapes")
  @Header("Cache-Control", "public, max-age=600")
  getShapes() {
    return this.shapes.getShapes();
  }

  @Get("wind")
  @Header("Cache-Control", "public, max-age=900")
  getWind() {
    return this.atlas.getWind();
  }

  @Get("beaches")
  @Header("Cache-Control", "public, max-age=900")
  getBeaches() {
    return this.atlas.getBeaches();
  }

  @Get("history")
  @Header("Cache-Control", "public, max-age=600")
  getHistory() {
    return this.atlas.getHistory();
  }

  @Get("passes")
  @Header("Cache-Control", "public, max-age=600")
  getPasses(@Query() { lat, lon }: CoordinatesQueryDto) {
    return this.sky.getPasses(lat, lon);
  }

  @Get("sky")
  @Header("Cache-Control", "public, max-age=60")
  getSky() {
    return this.sky.getSnapshot();
  }
}
