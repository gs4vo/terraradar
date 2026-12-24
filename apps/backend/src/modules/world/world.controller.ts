import { Controller, Get, Header } from "@nestjs/common";
import { WorldService } from "./world.service";

@Controller("world")
export class WorldController {
  constructor(private readonly world: WorldService) {}

  @Get()
  @Header("Cache-Control", "public, max-age=60")
  getSnapshot() {
    return this.world.getSnapshot();
  }
}
