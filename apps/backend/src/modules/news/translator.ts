import { createHash } from "node:crypto";
import { access, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Worker } from "node:worker_threads";
import { MODELS, ModelFiles } from "./models.data";
import { fixEnglish, fixPortuguese } from "./wording";

/**
 * Tradutor do Firefox (Bergamot), rodando aqui no servidor: não tem chave, limite nem custo.
 * Cada língua vai para o inglês e do inglês para o português.
 */
const HOST = "https://firefox-settings-attachments.cdn.mozilla.net/";
export const BATCH = 8;
const STEP_TIMEOUT = 90_000;

/** A biblioteca foi escrita para o navegador e não abre direto no Node: aqui ela é carregada como CommonJS. */
const BOOT = `{
  const { readFileSync } = require("node:fs");
  const { workerData } = require("node:worker_threads");
  const Module = require("node:module");
  const script = new Module(workerData);
  script.filename = workerData;
  script._compile(readFileSync(workerData, "utf8"), workerData);
}`;

type Pair = { from: string; to: string };

export const canTranslate = (lang: string): boolean => lang in MODELS;

async function modelFile(folder: string, [location, hash]: readonly [string, string]): Promise<Buffer> {
  const path = join(folder, hash);
  try {
    await access(path);
    return await readFile(path);
  } catch {
    // Ainda não foi baixado.
  }
  const response = await fetch(HOST + location, { signal: AbortSignal.timeout(180_000) });
  if (!response.ok) throw new Error(`Modelo de tradução: código ${response.status}`);
  const data = Buffer.from(await response.arrayBuffer());
  if (createHash("sha256").update(data).digest("hex") !== hash) throw new Error("Modelo de tradução diferente do esperado");
  await mkdir(folder, { recursive: true });
  await writeFile(`${path}.tmp`, data);
  await rename(`${path}.tmp`, path);
  return data;
}

class Engine {
  private readonly worker: Worker;
  private readonly pending = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>();
  private serial = 0;

  constructor() {
    const script = require.resolve("@browsermt/bergamot-translator/worker/translator-worker.js");
    this.worker = new Worker(BOOT, { eval: true, workerData: script });
    this.worker.on("message", ({ id, result, error }: { id: number; result?: unknown; error?: { message: string } }) => {
      const call = this.pending.get(id);
      this.pending.delete(id);
      if (error) call?.reject(new Error(error.message));
      else call?.resolve(result);
    });
    this.worker.on("error", (error: Error) => this.fail(error));
    this.worker.on("exit", () => this.fail(new Error("O tradutor parou")));
  }

  async load(pair: Pair, files: ModelFiles, folder: string): Promise<void> {
    const [model, shortlist, vocab] = await Promise.all([files.model, files.lex, files.vocab].map((file) => modelFile(folder, file)));
    await this.call("loadTranslationModel", pair, { model, shortlist, vocabs: [vocab], qualityModel: null, config: {} });
  }

  async translate(pair: Pair, texts: string[]): Promise<string[]> {
    const answers = (await this.call("translate", {
      models: [pair],
      texts: texts.map((text) => ({ text, html: false, qualityScores: false }))
    })) as Array<{ target: { text: string } }>;
    return answers.map(({ target }) => target.text);
  }

  call(name: string, ...args: unknown[]): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const id = ++this.serial;
      const timer = setTimeout(() => this.pending.get(id)?.reject(new Error("O tradutor demorou demais")), STEP_TIMEOUT);
      const settle = () => {
        clearTimeout(timer);
        this.pending.delete(id);
      };
      this.pending.set(id, {
        resolve: (value) => (settle(), resolve(value)),
        reject: (error) => (settle(), reject(error))
      });
      this.worker.postMessage({ id, name, args });
    });
  }

  close(): void {
    void this.worker.terminate();
  }

  private fail(error: Error): void {
    [...this.pending.values()].forEach(({ reject }) => reject(error));
  }
}

/**
 * Entrega cada lote assim que fica pronto. A memória do tradutor não volta depois de crescer:
 * cada língua usa um processo próprio, que termina no fim.
 */
export async function translate(lang: string, texts: string[], folder: string, onBatch: (start: number, results: string[]) => void): Promise<void> {
  const files = MODELS[lang];
  if (!files) throw new Error(`Sem tradução para ${lang}`);
  const engine = new Engine();
  try {
    await engine.call("initialize", {});
    if (lang !== "en") await engine.load({ from: lang, to: "en" }, files, folder);
    await engine.load({ from: "en", to: "pt" }, MODELS.en!, folder);
    for (let start = 0; start < texts.length; start += BATCH) {
      const batch = texts.slice(start, start + BATCH);
      const english = lang === "en" ? batch : await engine.translate({ from: lang, to: "en" }, batch);
      const portuguese = await engine.translate({ from: "en", to: "pt" }, english.map(fixEnglish));
      onBatch(start, portuguese.map(fixPortuguese));
    }
  } finally {
    engine.close();
  }
}
