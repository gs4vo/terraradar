import { Controller, Get, Param } from "@nestjs/common";
import { CountryService } from "./country.service";

@Controller("countries")
export class CountryController {
  constructor(private readonly countries: CountryService) {}

  @Get(":code")
  getCountry(@Param("code") code: string) {
    return this.countries.getByCode(code);
  }
}
