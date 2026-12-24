import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { CacheService } from "../../common/cache/cache.service";
import { HttpClientService } from "../../common/http/http-client.service";
import { WorldCamera } from "./cameras.types";
import { clustersUrl, Tile, toCameras } from "./windy";

/** Chave grátis da Windy, no código por escolha do dono do projeto. `WINDY_API_KEY` no ambiente troca por outra. */
const WINDY_KEY = "4zkGJWbiaIiVajLKIRHR0o6aJ1eaxUML";

const FRESH = 10 * 60;
const STALE = 30 * 60;

@Injectable()
export class CamerasService {
  private readonly logger = new Logger(CamerasService.name);
  private readonly key?: string;

  constructor(
    private readonly http: HttpClientService,
    private readonly cache: CacheService,
    config: ConfigService
  ) {
    this.key = config.get<string>("WINDY_API_KEY") || WINDY_KEY;
  }

  /** Sem a chave da Windy o app mostra só a seleção de câmeras dele. */
  get enabled(): boolean {
    return this.key !== undefined;
  }

  async inTiles(tiles: Tile[]): Promise<WorldCamera[]> {
    if (!this.key) return [];
    const headers = { "x-windy-api-key": this.key };
    const found = await Promise.all(
      tiles.map((tile) =>
        this.cache
          .staleWhileRevalidate(`cameras:${tile.z}/${tile.x}/${tile.y}`, FRESH, STALE, async () =>
            toCameras(await this.http.getJson<unknown>(clustersUrl(tile), { headers }))
          )
          .catch((error: unknown) => {
            this.logger.warn(`Câmeras da Windy: ${error instanceof Error ? error.message : "erro desconhecido"}`);
            return [];
          })
      )
    );
    return [...new Map(found.flat().map((camera) => [camera.id, camera])).values()];
  }
}
