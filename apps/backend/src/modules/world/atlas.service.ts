import { Injectable } from "@nestjs/common";
import { CacheService } from "../../common/cache/cache.service";
import { HttpClientService } from "../../common/http/http-client.service";
import { EonetProvider } from "./eonet.provider";
import { UsgsProvider } from "./usgs.provider";
import { SeaResponse, seaUrl, toBeaches } from "./sea";
import { ErddapTable, toWind, windUrl } from "./wind";
import { Beach, WindField, WorldHistory } from "./world.types";

const HOUR = 3600;
const DAYS = 30;

/** O que só é buscado quando alguém pede: o vento do mundo, a água das praias e os últimos 30 dias. */
@Injectable()
export class AtlasService {
  constructor(
    private readonly http: HttpClientService,
    private readonly cache: CacheService,
    private readonly usgs: UsgsProvider,
    private readonly eonet: EonetProvider
  ) {}

  getWind(): Promise<WindField> {
    // O modelo tem um passo a cada 3 horas. Vento velho demais seria enganoso: melhor dizer que não há.
    return this.cache.staleWhileRevalidate("wind:v1", HOUR, 9 * HOUR, async () =>
      toWind(await this.http.getJson<ErddapTable>(windUrl(Date.now()), { timeoutMs: 45_000 }))
    );
  }

  getBeaches(): Promise<Beach[]> {
    return this.cache.staleWhileRevalidate("beaches:v1", HOUR, 12 * HOUR, async () => toBeaches(await this.http.getJson<SeaResponse>(seaUrl())));
  }

  getHistory(): Promise<WorldHistory> {
    return this.cache.staleWhileRevalidate("history:v1", HOUR, 12 * HOUR, async () => {
      const to = Date.now();
      const [quakes, others] = await Promise.all([this.usgs.getPastQuakes(DAYS * 24 * HOUR * 1000), this.eonet.getPast(DAYS)]);
      return { from: to - DAYS * 24 * HOUR * 1000, to, events: [...others, ...quakes] };
    });
  }
}
