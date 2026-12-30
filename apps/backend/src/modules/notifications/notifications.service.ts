import { BadRequestException, Injectable, Logger, OnModuleDestroy, OnModuleInit, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { sendNotification, WebPushError } from "web-push";
import { alertsAt, AlertsService } from "../alerts/alerts.service";
import { ForecastService } from "../forecast/forecast.service";
import { WorldEvent } from "../world/world.types";
import { WorldService } from "../world/world.service";
import { Launch } from "../space/launches";
import { SpaceService } from "../space/space.service";
import { alertMessage, launchMessage, localTime, Message, rainMessage, waveMessage } from "./messages";
import { SubscriptionDto } from "./notifications.dto";
import { Subscription, SubscriptionsStore } from "./subscriptions.store";

const CHECK_MS = 5 * 60_000;
const MAX_SUBSCRIPTIONS = 5000;
/** A chuva do dia é conferida de manhã, no relógio da cidade. */
const MORNING = { from: 7, to: 10 };
/** Os amarelos são quase diários no verão: notificar todos faria a pessoa desligar tudo. */
const MIN_LEVEL = 2;
const HOUR_SECONDS = 3600;

/**
 * O servidor envia para o endereço que o navegador informa. Só os serviços de notificação conhecidos
 * são aceitos: sem isso, qualquer um poderia fazer o servidor chamar outro endereço.
 */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /^web\.push\.apple\.com$/,
  /^[\w-]+\.notify\.windows\.com$/
];

export const isPushEndpoint = (endpoint: string): boolean => {
  const url = URL.canParse(endpoint) ? new URL(endpoint) : undefined;
  return url?.protocol === "https:" && url.port === "" && PUSH_HOSTS.some((host) => host.test(url.hostname));
};

/** Pela posição do sol na cidade: ninguém quer acordar por uma curiosidade. */
const isWakingHour = (longitude: number, now: number) => {
  const hour = new Date(now + longitude * 240_000).getUTCHours();
  return hour >= 8 && hour < 22;
};

@Injectable()
export class NotificationsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly subject: string;
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly store: SubscriptionsStore,
    private readonly forecasts: ForecastService,
    private readonly inmet: AlertsService,
    private readonly world: WorldService,
    private readonly space: SpaceService,
    config: ConfigService
  ) {
    const site = config.get<string>("CORS_ORIGIN")?.split(",")[0]?.trim();
    this.subject = site?.startsWith("https://") ? site : "https://terraradar.com.br";
  }

  onModuleInit(): void {
    this.store.load().catch((error: unknown) => this.logger.error(`Notificações desligadas: ${String(error)}`));
    this.timer = setInterval(() => void this.check(), CHECK_MS);
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  async publicKey(): Promise<string> {
    await this.ready();
    return this.store.getKeys().publicKey;
  }

  async subscribe({ endpoint, keys, city, rain, alerts, waves, launches }: SubscriptionDto): Promise<void> {
    if (!isPushEndpoint(endpoint)) throw new BadRequestException("Serviço de notificação desconhecido");
    await this.ready();
    const known = this.store.get(endpoint);
    if (!known && this.store.all().length >= MAX_SUBSCRIPTIONS) {
      throw new ServiceUnavailableException("O limite de aparelhos inscritos foi atingido");
    }

    const place = { name: city.name, latitude: Number(city.latitude.toFixed(2)), longitude: Number(city.longitude.toFixed(2)) };
    const sameCity = known?.city.latitude === place.latitude && known.city.longitude === place.longitude;
    const subscription: Subscription = {
      endpoint,
      keys: { p256dh: keys.p256dh, auth: keys.auth },
      city: place,
      rain,
      alerts,
      waves,
      lastWave: known?.lastWave,
      // Um app ainda não atualizado não manda a lista: a que já existe continua valendo.
      launches: launches ? launches.map((id) => known?.launches?.find((reminder) => reminder.id === id) ?? { id }) : known?.launches,
      rainCheckedOn: sameCity ? known?.rainCheckedOn : undefined,
      // O que vale agora já está na tela de quem se inscreve: só os próximos viram notificação.
      seenAlerts: sameCity && known?.alerts ? known.seenAlerts : this.alertsFor(place).map((alert) => alert.id)
    };
    await this.store.put(subscription);

    if (!known) {
      const what = [rain && "quando for chover", alerts && "em caso de perigo", waves && "quando um terremoto passar", launches?.length && "quando o foguete for subir"].filter(Boolean).join(", ").replace(/, ([^,]*)$/, " e $1");
      await this.send(subscription, { title: "Notificações ligadas", body: `Você será avisado ${what}${rain || alerts || waves ? ` em ${place.name}` : ""}.`, tag: "inicio" }, HOUR_SECONDS);
    }
  }

  async unsubscribe(endpoint: string): Promise<void> {
    await this.ready();
    await this.store.remove(endpoint);
  }

  /** Roda a cada 5 minutos. Uma cidade com muitas pessoas usa a mesma previsão, que fica em cache. */
  async check(now = Date.now()): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.store.load();
      let changed = false;
      const quakes = this.world.quakes();
      const launches = this.store.all().some((subscription) => subscription.launches?.length) ? await this.space.getLaunches().catch(() => undefined) : undefined;
      for (const subscription of this.store.all()) {
        try {
          changed = (await this.checkOne(subscription, quakes, launches, now)) || changed;
        } catch (error) {
          this.logger.warn(`Notificação adiada: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      if (changed) await this.store.save();
    } catch (error) {
      this.logger.error(`Falha ao conferir as notificações: ${String(error)}`);
    } finally {
      this.running = false;
    }
  }

  private async checkOne(subscription: Subscription, quakes: WorldEvent[], launches: Launch[] | undefined, now: number): Promise<boolean> {
    const { city } = subscription;
    let changed = false;

    if (launches && subscription.launches?.length) changed = await this.checkLaunches(subscription, launches, now);

    if (subscription.alerts) {
      // Fora do Brasil não há avisos do INMET, e nada disto roda.
      const active = this.alertsFor(city, now);
      const seen = new Set(subscription.seenAlerts);
      const fresh = active.filter((alert) => alert.level >= MIN_LEVEL && !seen.has(alert.id));
      if (fresh.length > 0) {
        const { utcOffsetSeconds } = await this.forecasts.getForecast(city.latitude, city.longitude);
        const hour = Number(localTime(now, utcOffsetSeconds).slice(11, 13));
        // De madrugada só o grande perigo acorda alguém; os outros esperam a manhã.
        const waking = hour >= MORNING.from && hour < 22;
        const message = waking || fresh.some((alert) => alert.level === 3) ? alertMessage(city.name, fresh, now, utcOffsetSeconds) : null;
        if (message && (await this.send(subscription, message, 6 * HOUR_SECONDS))) {
          subscription.seenAlerts = active.filter((alert) => seen.has(alert.id) || fresh.includes(alert)).map((alert) => alert.id);
          changed = true;
        }
      }
    }

    if (subscription.waves) {
      const message = waveMessage(city, quakes, now);
      // A curiosidade perde a graça depois que a onda passou: fica pouco tempo na fila.
      if (message && message.quake !== subscription.lastWave && isWakingHour(city.longitude, now) && (await this.send(subscription, message, 20 * 60))) {
        subscription.lastWave = message.quake;
        changed = true;
      }
    }

    if (subscription.rain) {
      // Pela longitude já dá para saber se pode ser manhã lá, sem buscar a previsão do mundo todo a cada volta.
      const solarHour = new Date(now + city.longitude * 240_000).getUTCHours();
      if (solarHour < MORNING.from - 4 || solarHour > MORNING.to + 4) return changed;
      const forecast = await this.forecasts.getForecast(city.latitude, city.longitude);
      const local = localTime(now, forecast.utcOffsetSeconds);
      const hour = Number(local.slice(11, 13));
      const today = local.slice(0, 10);
      if (hour >= MORNING.from && hour < MORNING.to && subscription.rainCheckedOn !== today) {
        const message = rainMessage(city.name, forecast, now);
        if (!message || (await this.send(subscription, message, 4 * HOUR_SECONDS))) {
          subscription.rainCheckedOn = today;
          changed = true;
        }
      }
    }
    return changed;
  }

  private async checkLaunches(subscription: Subscription, launches: Launch[], now: number): Promise<boolean> {
    const { city } = subscription;
    const before = JSON.stringify(subscription.launches);
    const kept: NonNullable<Subscription["launches"]> = [];
    for (const reminder of subscription.launches ?? []) {
      const launch = launches.find(({ id }) => id === reminder.id);
      // Só um adiamento mostra hora, e para isso basta o fuso aproximado se a previsão não responder.
      const offset = launch && reminder.time && launch.time !== reminder.time ? await this.forecasts.getForecast(city.latitude, city.longitude).then(({ utcOffsetSeconds }) => utcOffsetSeconds, () => Math.round(city.longitude / 15) * HOUR_SECONDS) : 0;
      const result = launchMessage(reminder, launch, now, offset);
      // Se o envio falhar, fica como estava e tenta de novo na próxima volta.
      const sent = !result.message || (await this.send(subscription, result.message, 15 * 60));
      const next = sent ? result.reminder : reminder;
      if (next) kept.push(next);
    }
    subscription.launches = kept;
    return JSON.stringify(kept) !== before;
  }

  private alertsFor(city: Subscription["city"], now = Date.now()) {
    return alertsAt(this.inmet.all().alerts, city.latitude, city.longitude, now);
  }

  /** Devolve se a notificação foi entregue ao serviço do navegador. */
  protected async send(subscription: Subscription, message: Message, ttlSeconds: number): Promise<boolean> {
    try {
      await sendNotification({ endpoint: subscription.endpoint, keys: subscription.keys }, JSON.stringify(message), {
        vapidDetails: { subject: this.subject, ...this.store.getKeys() },
        TTL: ttlSeconds,
        urgency: "high",
        timeout: 10_000
      });
      return true;
    } catch (error) {
      const status = error instanceof WebPushError ? error.statusCode : undefined;
      if (status === 404 || status === 410) {
        // A pessoa desinstalou o app ou bloqueou as notificações.
        await this.store.remove(subscription.endpoint);
      } else {
        this.logger.warn(`Envio falhou (${status ?? "sem resposta"})`);
      }
      return false;
    }
  }

  private async ready(): Promise<void> {
    try {
      await this.store.load();
    } catch {
      throw new ServiceUnavailableException("As notificações estão indisponíveis");
    }
  }
}
