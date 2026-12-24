import { BadRequestException, Controller, Get, Header, Query } from "@nestjs/common";
import { CamerasService } from "./cameras.service";
import { parseTiles } from "./windy";

@Controller("cameras")
export class CamerasController {
  constructor(private readonly cameras: CamerasService) {}

  @Get()
  @Header("Cache-Control", "public, max-age=300")
  async inTiles(@Query("tiles") text = "") {
    const tiles = parseTiles(String(text));
    if (!tiles) throw new BadRequestException("Informe os blocos do mapa no formato z/x/y.");
    return { enabled: this.cameras.enabled, cameras: await this.cameras.inTiles(tiles) };
  }
}
