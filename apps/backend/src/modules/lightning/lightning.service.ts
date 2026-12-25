import { Injectable, Logger } from "@nestjs/common";
import { HttpClientService } from "../../common/http/http-client.service";
import { BUCKET, keyAt, keysIn, LightningFrame, listUrl, readFrame, startOf } from "./glm";

const HISTORY = 15 * 60_000;
/** Um arquivo novo sai a cada 20 segundos. */
const PAUSE = 8_000;
const TOO_OLD = 2 * 60_000;
const AT_ONCE = 8;

/**
 * Não busca nada sozinho: são uns 40 GB por mês. Quem puxa os arquivos novos são os
 * pedidos do app, e um só download serve para todo mundo.
 */
@Injectable()
export class LightningService {
  private readonly logger = new Logger(LightningService.name);
  private frames: LightningFrame[] = [];
  private lastKey?: string;
  private lastTry = 0;
  private running?: Promise<void>;

  constructor(private readonly http: HttpClientService) {}

  async since(time: number): Promise<{ now: number; frames: LightningFrame[] }> {
    const now = Date.now();
    if (!this.running && now - this.lastTry > PAUSE) {
      this.lastTry = now;
      this.running = this.refresh(now)
        .catch((error: unknown) => this.logger.warn(`Raios: ${error instanceof Error ? error.message : "erro desconhecido"}`))
        .finally(() => (this.running = undefined));
    }
    // Com dados recentes ninguém espera: os novos vão no próximo pedido.
    if (now - (this.frames.at(-1)?.at ?? 0) > TOO_OLD) await this.running;
    return { now: Date.now(), frames: this.frames.filter(({ at }) => at > time) };
  }

  private async refresh(now: number): Promise<void> {
    const oldest = keyAt(now - HISTORY);
    const after = this.lastKey && this.lastKey > oldest ? this.lastKey : oldest;
    const keys = keysIn(await this.http.getText(listUrl(after)));
    for (let i = 0; i < keys.length; i += AT_ONCE) {
      const batch = keys.slice(i, i + AT_ONCE);
      const found = await Promise.all(batch.map((key) => this.read(key)));
      this.frames.push(...found.filter((frame) => frame !== undefined));
      this.lastKey = batch.at(-1);
    }
    this.frames = this.frames.filter(({ at }) => at > now - HISTORY);
  }

  /** Um arquivo com defeito só deixa um buraco de 20 segundos. */
  private async read(key: string): Promise<LightningFrame | undefined> {
    const at = startOf(key);
    if (at === undefined) return undefined;
    try {
      return readFrame(at, await this.http.getBuffer(BUCKET + key));
    } catch (error) {
      this.logger.warn(`Raios, um arquivo: ${error instanceof Error ? error.message : "erro desconhecido"}`);
      return undefined;
    }
  }
}
