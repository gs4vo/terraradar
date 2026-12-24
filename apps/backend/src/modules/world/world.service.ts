import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { CacheService } from "../../common/cache/cache.service";
import { AlertsService } from "../alerts/alerts.service";
import { AlertWithArea } from "../alerts/alerts.types";
import { EonetProvider } from "./eonet.provider";
import { GdacsProvider } from "./gdacs.provider";
import { TsunamiProvider } from "./tsunami.provider";
import { UsgsProvider } from "./usgs.provider";
import { WorldEvent, WorldSnapshot, WorldSourceId } from "./world.types";

interface SourceState {
  updatedAt: string | null;
  ok: boolean;
  events: WorldEvent[];
}

const MINUTE = 60_000;
const REFRESH_MS: Record<WorldSourceId, number> = {
  tsunamis: 2 * MINUTE,
  quakes: 5 * MINUTE,
  storms: 5 * MINUTE,
  land: 5 * MINUTE,
  // Muda poucas vezes por dia, e o GDACS pede poucos acessos.
  disasters: 60 * MINUTE
};
const RETRY_MS = 5 * MINUTE;
/** Um alerta de tsunami que não conseguimos mais confirmar não pode continuar no mapa. */
const TSUNAMI_MAX_AGE_MS = 60 * MINUTE;
const KEEP_SECONDS = 2 * 86_400;
const FIRST_LOAD_WAIT_MS = 9000;

/**
 * As fontes chegam a levar 8 segundos ou mais. Por isso o servidor busca sozinho de tempos em tempos
 * e responde sempre com o que já tem; se uma fonte cai, os últimos dados dela continuam valendo.
 */
@Injectable()
export class WorldService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WorldService.name);
  private readonly state: Record<WorldSourceId, SourceState> = {
    quakes: { updatedAt: null, ok: false, events: [] },
    storms: { updatedAt: null, ok: false, events: [] },
    land: { updatedAt: null, ok: false, events: [] },
    disasters: { updatedAt: null, ok: false, events: [] },
    tsunamis: { updatedAt: null, ok: false, events: [] }
  };
  private readonly loaders: Record<WorldSourceId, () => Promise<WorldEvent[]>>;
  private readonly timers = new Map<WorldSourceId, NodeJS.Timeout>();
  private stopped = false;
  private firstLoad: Promise<unknown> = Promise.resolve();

  constructor(
    usgs: UsgsProvider,
    eonet: EonetProvider,
    gdacs: GdacsProvider,
    tsunami: TsunamiProvider,
    private readonly alerts: AlertsService,
    private readonly cache: CacheService
  ) {
    this.loaders = {
      quakes: () => usgs.getQuakes(),
      storms: () => eonet.getStorms(),
      land: () => eonet.getLandEvents(),
      disasters: () => gdacs.getDisasters(),
      tsunamis: () => tsunami.getTsunamis()
    };
  }

  onModuleInit(): void {
    this.firstLoad = Promise.all((Object.keys(this.loaders) as WorldSourceId[]).map((id) => this.keepFresh(id)));
  }

  onModuleDestroy(): void {
    this.stopped = true;
    this.timers.forEach((timer) => clearTimeout(timer));
  }

  async getSnapshot(): Promise<WorldSnapshot> {
    if (this.isEmpty()) {
      await Promise.race([
        this.firstLoad,
        new Promise((resolve) => setTimeout(resolve, FIRST_LOAD_WAIT_MS).unref())
      ]);
    }

    const { quakes, storms, land, disasters, tsunamis } = this.state;
    const alerts = this.alerts.all();
    const updated = Object.values(this.state).flatMap((source) => source.updatedAt ?? []).sort();
    const tsunamiAge = Date.now() - Date.parse(tsunamis.updatedAt ?? "");
    const status = ({ updatedAt, ok }: SourceState) => ({ updatedAt, ok });
    return {
      updatedAt: updated.at(-1) ?? null,
      sources: {
        quakes: status(quakes),
        storms: status(storms),
        land: status(land),
        disasters: status(disasters),
        tsunamis: status(tsunamis),
        alerts: { updatedAt: alerts.updatedAt, ok: alerts.updatedAt !== null }
      },
      events: [
        ...(tsunamiAge < TSUNAMI_MAX_AGE_MS ? tsunamis.events : []),
        ...alerts.alerts.map(toAlertEvent),
        ...storms.events,
        ...quakes.events,
        ...land.events,
        ...disasters.events
      ]
    };
  }

  quakes(): WorldEvent[] {
    return this.state.quakes.events;
  }

  async refresh(): Promise<void> {
    await Promise.all((Object.keys(this.loaders) as WorldSourceId[]).map((id) => this.refreshSource(id)));
  }

  private async keepFresh(id: WorldSourceId): Promise<void> {
    await this.refreshSource(id);
    if (this.stopped) return;
    const wait = this.state[id].ok ? REFRESH_MS[id] : Math.min(RETRY_MS, REFRESH_MS[id]);
    this.timers.set(id, setTimeout(() => void this.keepFresh(id), wait));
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

const round = (value: number) => Math.round(value * 100) / 100;

export function toAlertEvent({ polygons, ...alert }: AlertWithArea): WorldEvent {
  const outline = polygons.flatMap(([ring]) => ring ?? []);
  const middle = (axis: 0 | 1) => {
    const values = outline.map((point) => point[axis]);
    return round((Math.min(...values) + Math.max(...values)) / 2);
  };
  return {
    ...alert,
    id: `inmet-${alert.id}`,
    kind: "alert",
    time: new Date(alert.starts).toISOString(),
    longitude: middle(0),
    latitude: middle(1),
    url: `https://avisos.inmet.gov.br/${alert.id}`,
    area: polygons.map((rings) => rings.map((ring) => ring.map(([x, y]): [number, number] => [round(x), round(y)])))
  };
}
