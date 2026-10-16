import { Module } from "@nestjs/common";
import { NominatimProvider } from "./nominatim.provider";
import { SearchController } from "./search.controller";
import { SearchService } from "./search.service";
import { GEOCODING_PROVIDER } from "./search.types";

@Module({
  controllers: [SearchController],
  providers: [
    SearchService,
    {
      provide: GEOCODING_PROVIDER,
      useClass: NominatimProvider
    }
  ],
  exports: [SearchService]
})
export class SearchModule {}
