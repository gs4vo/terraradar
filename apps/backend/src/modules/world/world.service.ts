import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { CacheService } from "../../common/cache/cache.service";
import { EonetProvider } from "./eonet.provider";
import { UsgsProvider } from "./usgs.provider";
import { WorldEvent, WorldSnapshot, WorldSourceId } from "./world.types";

interface SourceState {
  updatedAt: string | null;
  ok: boolean;
  events: WorldEvent[];
}

const REFRESH_MS = 5 * 60_000;
const KEEP_SECONDS = 2 * 86_400;
const FIRST_LOAD_WAIT_MS = 9000;

/**
 * As fontes chegam a levar 8 segundos ou mais. Por isso o servidor busca sozinho a cada 5 minutos
 * e responde sempre com o que já tem; se uma fonte cai, os últimos dados dela continuam valendo.
 */
@Injectable()
export class WorldService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WorldService.name);
  private readonly state: Record<WorldSourceId, SourceState> = {
    quakes: { updatedAt: null, ok: false, events: [] },
    storms: { updatedAt: null, ok: false, events: [] },
    land: { updatedAt: null, ok: false, events: [] }
  };
  private readonly loaders: Record<WorldSourceId, () => Promise<WorldEvent[]>>;
  private timer?: NodeJS.Timeout;
  private firstLoad: Promise<unknown> = Promise.resolve();

  constructor(
    usgs: UsgsProvider,
    eonet: EonetProvider,
    private readonly cache: CacheService
  ) {
    this.loaders = {
      quakes: () => usgs.getQuakes(),
      storms: () => eonet.getStorms(),
      land: () => eonet.getLandEvents()
    };
  }

  onModuleInit(): void {
    this.firstLoad = this.refresh();
    this.timer = setInterval(() => void this.refresh(), REFRESH_MS);
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  async getSnapshot(): Promise<WorldSnapshot> {
    if (this.isEmpty()) {
      await Promise.race([
        this.firstLoad,
        new Promise((resolve) => setTimeout(resolve, FIRST_LOAD_WAIT_MS).unref())
      ]);
    }

    const { quakes, storms, land } = this.state;
    const updated = [quakes, storms, land].flatMap((source) => source.updatedAt ?? []).sort();
    const status = ({ updatedAt, ok }: SourceState) => ({ updatedAt, ok });
    return {
      updatedAt: updated.at(-1) ?? null,
      sources: { quakes: status(quakes), storms: status(storms), land: status(land) },
      events: [...storms.events, ...quakes.events, ...land.events]
    };
  }

  async refresh(): Promise<void> {
    await Promise.all((Object.keys(this.loaders) as WorldSourceId[]).map((id) => this.refreshSource(id)));
  }

  private async refreshSource(id: WorldSourceId): Promise<void> {
    const key = `world:v1:${id}`;
    try {
      const events = await this.loaders[id]();
      this.state[id] = { updatedAt: new Date().toISOString(), ok: true, events };
      await this.cache.set(key, this.state[id], KEEP_SECONDS);
    } catch (error) {
      const message = error instanceof Error ? error.message : "erro desconhecido";
      this.logger.warn(`Fonte ${id} falhou, mantendo os últimos dados: ${message}`);
      const saved = this.state[id].updatedAt ? null : await this.cache.get<SourceState>(key);
      this.state[id] = { ...(saved ?? this.state[id]), ok: false };
    }
  }

  private isEmpty(): boolean {
    return Object.values(this.state).every((source) => source.updatedAt === null);
  }
}
