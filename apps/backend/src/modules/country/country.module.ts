import { Module } from "@nestjs/common";
import { CountryController } from "./country.controller";
import { CountryService } from "./country.service";
import { COUNTRY_PROVIDER } from "./country.types";
import { RestCountriesProvider } from "./rest-countries.provider";

@Module({
  controllers: [CountryController],
  providers: [
    CountryService,
    {
      provide: COUNTRY_PROVIDER,
      useClass: RestCountriesProvider
    }
  ],
  exports: [CountryService]
})
export class CountryModule {}
