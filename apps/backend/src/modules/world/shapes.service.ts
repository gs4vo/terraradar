import { Injectable, Logger } from "@nestjs/common";
import { CacheService } from "../../common/cache/cache.service";
import { HttpClientService } from "../../common/http/http-client.service";
import { chooseShapes, DisasterShape, outlineOf } from "./shapes";

const HOUR = 3600;
const HEADERS = { "User-Agent": "TerraRadar/1.0" };
const LIST = "https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH";

/** Desastres reais de agora, para a pessoa colocar em cima da cidade dela. */
@Injectable()
export class ShapesService {
  private readonly logger = new Logger(ShapesService.name);

  constructor(
    private readonly http: HttpClientService,
    private readonly cache: CacheService
  ) {}

  getShapes(): Promise<DisasterShape[]> {
    return this.cache.staleWhileRevalidate("shapes:v1", 6 * HOUR, 48 * HOUR, () => this.load());
  }

  private async load(): Promise<DisasterShape[]> {
    const day = (offset: number) => new Date(Date.now() + offset * 24 * HOUR * 1000).toISOString().slice(0, 10);
    const query = `eventlist=TC;FL;WF&fromdate=${day(-7)}&todate=${day(1)}&alertlevel=green;orange;red`;
    const list = await this.http.getJson<{ features?: Parameters<typeof chooseShapes>[0] }>(`${LIST}?${query}`, { timeoutMs: 30_000, headers: HEADERS });
    const shapes = await Promise.all(
      chooseShapes(list.features ?? []).map(async ({ geometry, ...shape }): Promise<DisasterShape[]> => {
        try {
          const drawn = await this.http.getJson<{ features?: Parameters<typeof outlineOf>[1] }>(geometry, { timeoutMs: 20_000, headers: HEADERS });
          const outline = outlineOf(shape.kind, drawn.features ?? []);
          return outline ? [{ ...shape, outline }] : [];
        } catch (error) {
          this.logger.warn(`Contorno de ${shape.id}: ${error instanceof Error ? error.message : "erro desconhecido"}`);
          return [];
        }
      })
    );
    // Sem nada, melhor falhar e tentar de novo do que guardar uma lista vazia por horas.
    if (shapes.flat().length === 0) throw new Error("Nenhum contorno disponível no GDACS");
    return shapes.flat();
  }
}
