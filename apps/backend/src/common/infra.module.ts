import { Global, Module } from "@nestjs/common";
import { CacheService } from "./cache/cache.service";
import { HttpClientService } from "./http/http-client.service";

@Global()
@Module({
  providers: [CacheService, HttpClientService],
  exports: [CacheService, HttpClientService]
})
export class InfraModule {}
