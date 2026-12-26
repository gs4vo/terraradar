import { Controller, Get, Header } from "@nestjs/common";
import { RadiosService } from "./radios.service";
import { SongsService } from "./songs.service";

@Controller("radios")
export class RadiosController {
  constructor(
    private readonly radios: RadiosService,
    private readonly songs: SongsService
  ) {}

  @Get()
  @Header("Cache-Control", "public, max-age=3600")
  getStations() {
    return this.radios.getStations();
  }

  @Get("playing")
  @Header("Cache-Control", "public, max-age=15")
  getPlaying() {
    return this.songs.playing();
  }
}
