import { Injectable } from "@nestjs/common";
import { lookup } from "node:dns/promises";
import { isPrivateAddress } from "../../common/http/private-address";
import { RadioStation } from "./radios";
import { RadiosService } from "./radios.service";
import { readSong, Song, spread } from "./songs";

const PER_COUNTRY = 3;
const TRIED = 90;
const AT_ONCE = 16;
const PATIENCE = 7000;
const PAUSE = 60_000;
/** Quem não diz a música volta a ser perguntado só depois disto. */
const QUIET = 3 * 3_600_000;
const FRESH = 6 * 60_000;
const MOST_BYTES = 200_000;

/** Só pergunta às rádios enquanto alguém está olhando, e uma rodada serve para todo mundo. */
@Injectable()
export class SongsService {
  private readonly songs = new Map<string, Song>();
  private readonly quiet = new Map<string, number>();
  private running?: Promise<void>;
  private lastRound = 0;

  constructor(private readonly radios: RadiosService) {}

  async playing(): Promise<Song[]> {
    const now = Date.now();
    if (!this.running && now - this.lastRound > PAUSE) {
      this.lastRound = now;
      this.running = this.round()
        .catch(() => undefined)
        .finally(() => (this.running = undefined));
    }
    // Na primeira vez, espera um pouco pelas mais rápidas em vez de devolver vazio.
    if (this.recent().length === 0) await Promise.race([this.running, new Promise((resolve) => setTimeout(resolve, 5000))]);
    return this.recent();
  }

  private recent(): Song[] {
    return [...this.songs.values()].filter(({ at }) => Date.now() - at < FRESH).sort((a, b) => b.at - a.at);
  }

  private async round(): Promise<void> {
    const queue = spread(await this.radios.getStations(), PER_COUNTRY, 400)
      .filter(({ id }) => Date.now() - (this.quiet.get(id) ?? 0) > QUIET)
      .slice(0, TRIED);
    const work = async () => {
      for (let station = queue.shift(); station; station = queue.shift()) await this.ask(station);
    };
    await Promise.all(Array.from({ length: AT_ONCE }, work));
  }

  private async ask(station: RadioStation): Promise<void> {
    const metadata = await this.metadata(station.stream).catch(() => undefined);
    const song = metadata && readSong(metadata, station.name);
    if (song) this.songs.set(station.id, { id: station.id, ...song, at: Date.now() });
    else this.songs.delete(station.id);
    // Um intervalo comercial não condena a rádio: só fica de fora quem nem manda esse campo.
    if (!metadata) this.quiet.set(station.id, Date.now());
  }

  /** Ouve só até o primeiro nome de música, uns 20 KB, e desliga. */
  private async metadata(stream: string): Promise<Buffer | undefined> {
    const signal = AbortSignal.timeout(PATIENCE);
    let url = new URL(stream);
    for (let hops = 0; hops < 4; hops++) {
      // O endereço vem de um catálogo aberto: nunca deixa o servidor bater na própria rede.
      if (url.protocol !== "https:" || (await lookup(url.hostname, { all: true })).some(({ address }) => isPrivateAddress(address))) return undefined;
      const response = await fetch(url, { headers: { "Icy-MetaData": "1", "User-Agent": "TerraRadar/1.0" }, redirect: "manual", signal });
      const location = response.headers.get("location");
      if (response.status >= 300 && response.status < 400 && location) {
        await response.body?.cancel();
        url = new URL(location, url);
        continue;
      }
      const every = Number(response.headers.get("icy-metaint"));
      if (!response.ok || !response.body || !(every > 0) || every > MOST_BYTES) {
        await response.body?.cancel();
        return undefined;
      }
      return await firstNote(response.body, every);
    }
    return undefined;
  }
}

/** O texto vem depois de `every` bytes de som: um byte com o tamanho dividido por 16, e o texto. Vazio, vale o próximo. */
async function firstNote(body: ReadableStream<Uint8Array>, every: number): Promise<Buffer | undefined> {
  const reader = body.getReader();
  let buffer = Buffer.alloc(0);
  let start = every;
  try {
    while (buffer.length < MOST_BYTES) {
      const { done, value } = await reader.read();
      if (done) return undefined;
      buffer = Buffer.concat([buffer, value]);
      while (buffer.length > start) {
        const size = buffer[start]! * 16;
        if (buffer.length < start + 1 + size) break;
        if (size > 0) return buffer.subarray(start + 1, start + 1 + size);
        start += 1 + every;
      }
    }
    return undefined;
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}
