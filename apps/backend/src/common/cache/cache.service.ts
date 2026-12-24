import { Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import Redis from "ioredis";

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

interface Stamped<T> {
  storedAt: number;
  value: T;
}

const MAX_MEMORY_ENTRIES = 2000;

@Injectable()
export class CacheService implements OnModuleDestroy {
  private readonly logger = new Logger(CacheService.name);
  private readonly memory = new Map<string, MemoryEntry>();
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private readonly redis?: Redis;

  constructor(config: ConfigService) {
    const redisUrl = config.get<string>("REDIS_URL");
    if (!redisUrl) {
      return;
    }

    this.redis = new Redis(redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false
    });
    this.redis.on("error", (error: Error) => {
      this.logger.warn(`Redis indisponível, usando memória: ${error.message}`);
    });
    void this.redis.connect().catch(() => undefined);
  }

  async get<T>(key: string): Promise<T | null> {
    const raw = await this.getRaw(key);
    if (!raw) {
      return null;
    }

    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    const payload = JSON.stringify(value);
    if (this.redis?.status === "ready") {
      try {
        await this.redis.set(key, payload, "EX", ttlSeconds);
        return;
      } catch {
        // Cai para a memória: uma falha no cache nunca pode derrubar a resposta.
      }
    }

    if (this.memory.size >= MAX_MEMORY_ENTRIES) {
      const oldest = this.memory.keys().next().value;
      if (oldest !== undefined) {
        this.memory.delete(oldest);
      }
    }
    this.memory.set(key, { value: payload, expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  /**
   * Devolve o valor guardado na hora. Se ele já passou do prazo "fresco", atualiza em segundo plano;
   * só espera a fonte externa quando não há nada guardado.
   */
  async staleWhileRevalidate<T>(
    key: string,
    freshSeconds: number,
    staleSeconds: number,
    loader: () => Promise<T>
  ): Promise<T> {
    const cached = await this.get<Stamped<T>>(key);
    if (!cached) {
      return this.load(key, staleSeconds, loader);
    }

    if (Date.now() - cached.storedAt > freshSeconds * 1000) {
      void this.load(key, staleSeconds, loader).catch((error: unknown) => {
        const message = error instanceof Error ? error.message : "erro desconhecido";
        this.logger.warn(`Mantendo valor anterior de ${key.split(":")[0]}: ${message}`);
      });
    }
    return cached.value;
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redis?.status === "ready") {
      await this.redis.quit();
    } else {
      this.redis?.disconnect();
    }
  }

  /** Requisições simultâneas pela mesma chave compartilham uma única chamada externa. */
  private load<T>(key: string, ttlSeconds: number, loader: () => Promise<T>): Promise<T> {
    const running = this.inFlight.get(key);
    if (running) {
      return running as Promise<T>;
    }

    const task = loader()
      .then(async (value) => {
        await this.set<Stamped<T>>(key, { storedAt: Date.now(), value }, ttlSeconds);
        return value;
      })
      .finally(() => this.inFlight.delete(key));
    this.inFlight.set(key, task);
    return task;
  }

  private async getRaw(key: string): Promise<string | null> {
    if (this.redis?.status === "ready") {
      try {
        const value = await this.redis.get(key);
        if (value) {
          return value;
        }
      } catch {
        // Segue para a memória.
      }
    }

    const entry = this.memory.get(key);
    if (!entry) {
      return null;
    }
    if (entry.expiresAt < Date.now()) {
      this.memory.delete(key);
      return null;
    }
    return entry.value;
  }
}
