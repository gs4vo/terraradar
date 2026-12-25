import { BadRequestException, Controller, Get, Header, Query } from "@nestjs/common";
import { CamerasService } from "./cameras.service";
import { parseTiles, sunIsLow, topUrls } from "./windy";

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

  @Get("top")
  @Header("Cache-Control", "public, max-age=300")
  async top(@Query("group") group = "") {
    const urls = topUrls(String(group));
    if (!urls) throw new BadRequestException("Esse grupo de câmeras não existe.");
    const cameras = await this.cameras.top(urls);
    const now = Date.now();
    return { enabled: this.cameras.enabled, cameras: group === "sun" ? cameras.filter((camera) => sunIsLow(camera, now)) : cameras };
  }
}
