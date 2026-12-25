import { Controller, Get, Header } from "@nestjs/common";
import { RadiosService } from "./radios.service";

@Controller("radios")
export class RadiosController {
  constructor(private readonly radios: RadiosService) {}

  @Get()
  @Header("Cache-Control", "public, max-age=3600")
  getStations() {
    return this.radios.getStations();
  }
}
