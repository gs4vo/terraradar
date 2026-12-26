import { Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import { connect, Socket } from "node:net";
import { readRecord } from "./miniseed";
import { DOWNLOADED, STATIONS } from "./stations";
import { Chunk, RATE, Trace } from "./trace";

const HOST = "geofon.gfz.de";
const PORT = 18000;
const PACKET = 520;
const BLOCK = 512;
const DOWNLOADS = "https://service.earthscope.org/fdsnws/dataselect/1/query";
const EVERY = 30_000;
const BACKLOG = 5 * 60_000;
/** Sem ninguém olhando, a conexão é solta. */
const IDLE = 90_000;
const RETRY = 10_000;
/** Uma conexão muda por este tempo morreu. */
const SILENCE = 60_000;
/** Sem dados há mais que isto, a estação está fora do ar. */
const STALE = 6 * 60_000;

/** Sismógrafos ao vivo. Só busca enquanto alguém está olhando, e uma busca serve para todo mundo. */
@Injectable()
export class GroundService implements OnModuleDestroy {
  private readonly logger = new Logger(GroundService.name);
  private readonly traces = new Map<string, Trace>();
  private socket?: Socket;
  private lastLook = 0;
  private lastTry = 0;
  private lastData = 0;
  private timer?: NodeJS.Timeout;
  private lastDownload = 0;
  private downloading = false;

  stations() {
    this.look();
    const now = Date.now();
    return {
      now,
      stations: [...DOWNLOADED, ...STATIONS].flatMap((station) => {
        const trace = this.traces.get(station.id);
        return trace && now - trace.lastAt < STALE ? [{ ...station, level: trace.level() }] : [];
      })
    };
  }

  trace(id: string, since: number): { now: number; rate: number; chunks: Chunk[] } {
    this.look();
    return { now: Date.now(), rate: RATE, chunks: this.traces.get(id)?.since(since) ?? [] };
  }

  onModuleDestroy(): void {
    this.close();
  }

  private look(): void {
    this.lastLook = Date.now();
    if (!this.socket && this.lastLook - this.lastTry > RETRY) this.open();
    if (!this.downloading && this.lastLook - this.lastDownload > EVERY) void this.download();
  }

  /** Pede a cada estação só o que falta desde a última vez. */
  private async download(): Promise<void> {
    this.downloading = true;
    const now = (this.lastDownload = Date.now());
    const time = (at: number) => new Date(at).toISOString().slice(0, 19);
    const lines = DOWNLOADED.map(({ id }) => {
      const from = Math.max(now - BACKLOG, this.traces.get(id)?.lastAt ?? 0);
      return `${id.replace(".", " ")} 00 BHZ ${time(from)} ${time(now)}`;
    });
    try {
      const response = await fetch(DOWNLOADS, { method: "POST", headers: { "User-Agent": "TerraRadar/1.0" }, body: ["quality=B", ...lines, ""].join("\n"), signal: AbortSignal.timeout(25_000) });
      if (!response.ok) throw new Error(`a rede mundial respondeu ${response.status}`);
      const data = Buffer.from(await response.arrayBuffer());
      for (let start = 0; start + BLOCK <= data.length; start += BLOCK) this.read(data.subarray(start, start + BLOCK));
    } catch (error) {
      this.logger.warn(`Sismógrafos: ${error instanceof Error ? error.message : "erro desconhecido"}`);
    } finally {
      this.downloading = false;
    }
  }

  private open(): void {
    this.lastTry = this.lastData = Date.now();
    const from = new Date(this.lastTry - BACKLOG);
    const time = [from.getUTCFullYear(), from.getUTCMonth() + 1, from.getUTCDate(), from.getUTCHours(), from.getUTCMinutes(), from.getUTCSeconds()].join(",");
    const commands = STATIONS.flatMap(({ id }) => {
      const [network, name] = id.split(".");
      return [`STATION ${name} ${network}`, "SELECT BHZ.D", `TIME ${time}`];
    });
    let sent = 0;
    let streaming = false;
    let buffer = Buffer.alloc(0);
    const socket = connect(PORT, HOST);
    this.socket = socket;
    const next = () => {
      streaming = sent === commands.length;
      socket.write(`${streaming ? "END" : commands[sent++]}\r\n`);
    };
    socket.on("connect", next);
    socket.on("data", (data: Buffer) => {
      this.lastData = Date.now();
      buffer = Buffer.concat([buffer, data]);
      // Cada pedido espera a resposta do anterior. "ERROR" é só uma estação que saiu da rede.
      for (let end = buffer.indexOf("\r\n"); !streaming && end >= 0; end = buffer.indexOf("\r\n")) {
        buffer = buffer.subarray(end + 2);
        next();
      }
      while (streaming && buffer.length >= PACKET) {
        if (buffer.toString("latin1", 0, 2) !== "SL") return this.close();
        this.read(buffer.subarray(8, PACKET));
        buffer = buffer.subarray(PACKET);
      }
    });
    socket.on("error", (error) => this.logger.warn(`Sismógrafos: ${error.message}`));
    socket.on("close", () => {
      if (this.socket === socket) this.close();
    });
    this.timer = setInterval(() => {
      const now = Date.now();
      if (now - this.lastLook > IDLE || now - this.lastData > SILENCE) this.close();
    }, 15_000);
    this.timer.unref();
  }

  private read(data: Buffer): void {
    try {
      const record = readRecord(data);
      if (!record || ![...STATIONS, ...DOWNLOADED].some(({ id }) => id === record.station)) return;
      let trace = this.traces.get(record.station);
      if (!trace) this.traces.set(record.station, (trace = new Trace()));
      trace.add(record.at, record.rate, record.samples);
    } catch (error) {
      // Um bloco com defeito só deixa um buraco no traço.
      this.logger.warn(`Sismógrafos, um bloco: ${error instanceof Error ? error.message : "erro desconhecido"}`);
    }
  }

  private close(): void {
    clearInterval(this.timer);
    this.socket?.destroy();
    this.socket = undefined;
  }
}
