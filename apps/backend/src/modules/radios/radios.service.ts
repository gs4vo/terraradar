import { Injectable, Logger, OnModuleInit, ServiceUnavailableException } from "@nestjs/common";
import { CacheService } from "../../common/cache/cache.service";
import { HttpClientService } from "../../common/http/http-client.service";
import { catalogUrl, chooseStations, HOSTS, QUERIES, RadioStation } from "./radios";

const DAY = 24 * 60 * 60;

@Injectable()
export class RadiosService implements OnModuleInit {
  private readonly logger = new Logger(RadiosService.name);

  constructor(
    private readonly http: HttpClientService,
    private readonly cache: CacheService
  ) {}

  /** O catálogo é grande e demora: já busca quando o servidor liga, antes do primeiro visitante. */
  onModuleInit(): void {
    void this.getStations().catch((error: unknown) => this.logger.warn(`Rádios: ${error instanceof Error ? error.message : "erro desconhecido"}`));
  }

  getStations(): Promise<RadioStation[]> {
    return this.cache.staleWhileRevalidate("radios:v1", DAY, 14 * DAY, async () => {
      const lists: unknown[][] = [];
      for (const query of QUERIES) lists.push(await this.fetchList(query));
      return chooseStations(lists.flat());
    });
  }

  private async fetchList(query: Record<string, string>): Promise<unknown[]> {
    for (const host of HOSTS) {
      try {
        const list = await this.http.getJson<unknown>(catalogUrl(host, query), { timeoutMs: 45_000, headers: { "User-Agent": "TerraRadar/1.0" } });
        if (Array.isArray(list) && list.length > 0) return list as unknown[];
      } catch (error) {
        this.logger.warn(`Rádios em ${host}: ${error instanceof Error ? error.message : "erro desconhecido"}`);
      }
    }
    throw new ServiceUnavailableException("O catálogo de rádios não respondeu.");
  }
}
