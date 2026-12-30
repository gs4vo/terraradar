import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { generateVAPIDKeys } from "web-push";

/** Um foguete que a pessoa quer ver subir. */
export interface LaunchReminder {
  id: string;
  /** O horário da última vez em que olhamos, para notar um adiamento. */
  time?: string;
  told?: boolean;
}

export interface Subscription {
  /** Endereço que o navegador criou para este aparelho. */
  endpoint: string;
  keys: { p256dh: string; auth: string };
  city: { name: string; latitude: number; longitude: number };
  rain: boolean;
  alerts: boolean;
  /** Ondas de terremotos fortes passando embaixo da cidade. As inscrições antigas não têm. */
  waves?: boolean;
  /** Último terremoto avisado. */
  lastWave?: string;
  launches?: LaunchReminder[];
  /** Dia (no relógio da cidade) em que a chuva já foi conferida. */
  rainCheckedOn?: string;
  /** Avisos do INMET que esta pessoa já recebeu ou viu ao se inscrever. */
  seenAlerts: string[];
}

export interface PushKeys {
  publicKey: string;
  privateKey: string;
}

interface Saved {
  keys: PushKeys;
  subscriptions: Subscription[];
}

/**
 * As inscrições ficam em um arquivo só, em DATA_DIR. As chaves são criadas na primeira vez e
 * precisam continuar as mesmas: se o arquivo se perder, os aparelhos se inscrevem de novo ao abrir o app.
 */
@Injectable()
export class SubscriptionsStore implements OnModuleDestroy {
  private readonly logger = new Logger(SubscriptionsStore.name);
  private readonly file: string;
  private readonly items = new Map<string, Subscription>();
  private keys?: PushKeys;
  private loading?: Promise<void>;
  private writing: Promise<void> = Promise.resolve();

  constructor(config: ConfigService) {
    this.file = join(config.get<string>("DATA_DIR") ?? "data", "notifications.json");
  }

  async onModuleDestroy(): Promise<void> {
    await this.writing;
  }

  load(): Promise<void> {
    this.loading ??= this.read().catch((error: unknown) => {
      this.loading = undefined;
      throw error;
    });
    return this.loading;
  }

  getKeys(): PushKeys {
    if (!this.keys) throw new Error("As inscrições ainda não foram carregadas");
    return this.keys;
  }

  all(): Subscription[] {
    return [...this.items.values()];
  }

  get(endpoint: string): Subscription | undefined {
    return this.items.get(endpoint);
  }

  async put(subscription: Subscription): Promise<void> {
    this.items.set(subscription.endpoint, subscription);
    await this.save();
  }

  async remove(endpoint: string): Promise<void> {
    if (this.items.delete(endpoint)) await this.save();
  }

  /** Grava um arquivo novo e troca de nome: uma queda no meio não estraga o que já existia. */
  save(): Promise<void> {
    const write = async () => {
      const saved: Saved = { keys: this.getKeys(), subscriptions: this.all() };
      await writeFile(`${this.file}.tmp`, JSON.stringify(saved), { mode: 0o600 });
      await rename(`${this.file}.tmp`, this.file);
    };
    const result = this.writing.then(write);
    this.writing = result.catch((error: unknown) => this.logger.error(`Não foi possível gravar as inscrições: ${String(error)}`));
    return result;
  }

  private async read(): Promise<void> {
    await mkdir(dirname(this.file), { recursive: true });
    let raw: string | undefined;
    try {
      raw = await readFile(this.file, "utf8");
    } catch (error) {
      // Só um arquivo que não existe autoriza criar chaves novas.
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    if (raw === undefined) {
      this.keys = generateVAPIDKeys();
      await this.save();
      return;
    }
    const saved = JSON.parse(raw) as Saved;
    this.keys = saved.keys;
    saved.subscriptions.forEach((subscription) => this.items.set(subscription.endpoint, subscription));
  }
}
