import { Controller, Get, Header, Query } from "@nestjs/common";
import { Matches } from "class-validator";
import { PlanetService } from "./planet.service";

class CountryQueryDto {
  @Matches(/^[A-Z]{2}$/)
  country!: string;
}

@Controller("planet")
export class PlanetController {
  constructor(private readonly planet: PlanetService) {}

  @Get("buoys")
  @Header("Cache-Control", "public, max-age=300")
  getBuoys() {
    return this.planet.getBuoys();
  }

  @Get("space")
  @Header("Cache-Control", "public, max-age=1800")
  getSpace() {
    return this.planet.getSpace();
  }

  @Get("curiosity")
  @Header("Cache-Control", "public, max-age=3600")
  getCuriosity(@Query() { country }: CountryQueryDto) {
    return this.planet.getCuriosity(country);
  }
}
