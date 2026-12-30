import { Controller, Get, Header } from "@nestjs/common";
import { SpaceService } from "./space.service";

@Controller("space")
export class SpaceController {
  constructor(private readonly space: SpaceService) {}

  @Get("launches")
  @Header("Cache-Control", "public, max-age=60")
  getLaunches() {
    return this.space.getLaunches();
  }

  @Get("crews")
  @Header("Cache-Control", "public, max-age=3600")
  getCrews() {
    return this.space.getCrews();
  }

  @Get("orbits")
  @Header("Cache-Control", "public, max-age=600")
  getOrbits() {
    return this.space.getOrbits();
  }

  @Get("earth")
  @Header("Cache-Control", "public, max-age=1800")
  getEarth() {
    return this.space.getEarth();
  }

  @Get("antennas")
  @Header("Cache-Control", "public, max-age=10")
  getAntennas() {
    return this.space.getAntennas();
  }
}
