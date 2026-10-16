import { Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import Redis from "ioredis";

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

@Injectable()
export class CacheService implements OnModuleDestroy {
  private readonly logger = new Logger(CacheService.name);
  private readonly memoryCache = new Map<string, MemoryEntry>();
  private readonly redis?: Redis;

  constructor(config: ConfigService) {
    const redisUrl = config.get<string>("REDIS_URL");
    if (redisUrl) {
      this.redis = new Redis(redisUrl, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false
      });
      this.redis.on("error", (error: Error) => {
        this.logger.warn(`Redis unavailable, using memory fallback: ${error.message}`);
      });
      void this.redis.connect().catch((error: Error) => {
        this.logger.warn(`Redis connection failed, using memory fallback: ${error.message}`);
      });
    }
  }

  async get<T>(key: string): Promise<T | null> {
    const cached = await this.getRaw(key);
    if (!cached) {
      return null;
    }

    try {
      return JSON.parse(cached) as T;
    } catch {
      return null;
    }
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    const payload = JSON.stringify(value);
    if (this.redis?.status === "ready") {
      await this.redis.set(key, payload, "EX", ttlSeconds);
      return;
    }

    this.memoryCache.set(key, {
      value: payload,
      expiresAt: Date.now() + ttlSeconds * 1000
    });
  }

  async remember<T>(key: string, ttlSeconds: number, loader: () => Promise<T>): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) {
      return cached;
    }

    const value = await loader();
    await this.set(key, value, ttlSeconds);
    return value;
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redis) {
      await this.redis.quit();
    }
  }

  private async getRaw(key: string): Promise<string | null> {
    if (this.redis?.status === "ready") {
      return this.redis.get(key);
    }

    const entry = this.memoryCache.get(key);
    if (!entry) {
      return null;
    }

    if (entry.expiresAt < Date.now()) {
      this.memoryCache.delete(key);
      return null;
    }

    return entry.value;
  }
}
