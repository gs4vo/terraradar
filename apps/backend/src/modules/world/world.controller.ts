import { Controller, Get, Header } from "@nestjs/common";
import { SkyService } from "./sky.service";
import { WorldService } from "./world.service";

@Controller("world")
export class WorldController {
  constructor(
    private readonly world: WorldService,
    private readonly sky: SkyService
  ) {}

  @Get()
  @Header("Cache-Control", "public, max-age=60")
  getSnapshot() {
    return this.world.getSnapshot();
  }

  @Get("sky")
  @Header("Cache-Control", "public, max-age=60")
  getSky() {
    return this.sky.getSnapshot();
  }
}
