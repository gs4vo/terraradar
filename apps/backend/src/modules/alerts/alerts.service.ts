import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { CacheService } from "../../common/cache/cache.service";
import { AlertsResponse, AlertWithArea, WeatherAlert } from "./alerts.types";
import { covers, InmetProvider } from "./inmet.provider";

interface State {
  updatedAt: string | null;
  alerts: AlertWithArea[];
}

const KEY = "alerts:v1";
const REFRESH_MS = 10 * 60_000;
const KEEP_SECONDS = 86_400;
/** Sem notícia do INMET por tanto tempo, um aviso pode já ter sido cancelado: melhor não mostrar. */
const MAX_AGE_MS = 6 * 3_600_000;
const FIRST_LOAD_WAIT_MS = 5000;

/** Busca os avisos do país inteiro de tempos em tempos e responde da memória. */
@Injectable()
export class AlertsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AlertsService.name);
  private state: State = { updatedAt: null, alerts: [] };
  private timer?: NodeJS.Timeout;
  private firstLoad: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly inmet: InmetProvider,
    private readonly cache: CacheService
  ) {}

  onModuleInit(): void {
    this.firstLoad = this.refresh();
    this.timer = setInterval(() => void this.refresh(), REFRESH_MS);
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  async at(latitude: number, longitude: number): Promise<AlertsResponse> {
    if (!this.state.updatedAt) {
      await Promise.race([
        this.firstLoad,
        new Promise((resolve) => setTimeout(resolve, FIRST_LOAD_WAIT_MS).unref())
      ]);
    }
    const { updatedAt, alerts } = this.all();
    return { updatedAt, alerts: alertsAt(alerts, latitude, longitude, Date.now()) };
  }

  /** Os avisos do país inteiro que ainda não acabaram. */
  all(): State {
    const { updatedAt, alerts } = this.state;
    const now = Date.now();
    if (!updatedAt || now - Date.parse(updatedAt) > MAX_AGE_MS) return { updatedAt, alerts: [] };
    return { updatedAt, alerts: alerts.filter((alert) => Date.parse(alert.ends) > now) };
  }

  async refresh(): Promise<void> {
    try {
      this.state = { updatedAt: new Date().toISOString(), alerts: await this.inmet.getAlerts() };
      await this.cache.set(KEY, this.state, KEEP_SECONDS);
    } catch (error) {
      this.logger.warn(`INMET falhou, mantendo os últimos avisos: ${error instanceof Error ? error.message : error}`);
      if (!this.state.updatedAt) this.state = (await this.cache.get<State>(KEY)) ?? this.state;
    }
  }
}

/** Os que valem neste ponto e ainda não acabaram: primeiro os que já começaram, depois os mais graves. */
export function alertsAt(alerts: AlertWithArea[], latitude: number, longitude: number, now: number): WeatherAlert[] {
  const waiting = (alert: WeatherAlert) => Number(Date.parse(alert.starts) > now);
  return alerts
    .filter((alert) => Date.parse(alert.ends) > now && covers(alert.polygons, longitude, latitude))
    .map(({ polygons: _polygons, ...alert }) => alert)
    .sort((a, b) => waiting(a) - waiting(b) || b.level - a.level || Date.parse(a.starts) - Date.parse(b.starts));
}
