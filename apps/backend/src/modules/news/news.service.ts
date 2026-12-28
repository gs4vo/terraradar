import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Injectable, Logger, OnModuleDestroy, OnModuleInit, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { HttpClientService } from "../../common/http/http-client.service";
import { isOriginalPhoto, lighterPhoto, pageImage, parseFeed } from "./feed";
import { Article, NewsSnapshot } from "./news.types";
import { SOURCES } from "./sources";
import { buildStories } from "./stories";
import { BATCH, canTranslate, translate } from "./translator";

const REFRESH_MS = 10 * 60_000;
const MAX_AGE = 36 * 3600_000;
const FEEDS_AT_ONCE = 8;
/** Fotos que faltam ou são pesadas demais, procuradas na página da matéria: poucas por vez, para não pesar em nenhum jornal. */
const PAGES_PER_ROUND = 80;
const PAGES_AT_ONCE = 5;
const MAX_FAILURES = 2;
const HEADERS = { "User-Agent": "TerraRadar/1.0" };

async function each<T>(items: T[], atOnce: number, work: (item: T) => Promise<void>): Promise<void> {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: atOnce }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) await work(item);
    })
  );
}

const reason = (error: unknown) => (error instanceof Error ? error.message : "erro desconhecido");

/** Nem todo jornal usa UTF-8: o próprio arquivo diz qual é a codificação. */
export function readXml(data: ArrayBuffer): string {
  const head = Buffer.from(data.slice(0, 200)).toString("latin1");
  try {
    return new TextDecoder(/encoding=["']([\w-]+)/.exec(head)?.[1] ?? "utf-8").decode(data);
  } catch {
    return new TextDecoder().decode(data);
  }
}

@Injectable()
export class NewsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NewsService.name);
  private readonly sources = new Map(SOURCES.map((source) => [source.id, source]));
  private readonly folder: string;
  private readonly articles = new Map<string, Article>();
  private readonly failures = new Map<string, number>();
  private readonly pagesTried = new Set<string>();
  private snapshot?: NewsSnapshot;
  private timer?: NodeJS.Timeout;
  private stopped = false;

  constructor(
    private readonly http: HttpClientService,
    config: ConfigService
  ) {
    this.folder = config.get<string>("DATA_DIR") ?? "data";
  }

  /** Quem abre a aba nunca espera pelos jornais: tudo é preparado aqui, de tempos em tempos. */
  onModuleInit(): void {
    void this.start();
  }

  onModuleDestroy(): void {
    this.stopped = true;
    clearTimeout(this.timer);
  }

  getSnapshot(): NewsSnapshot {
    if (!this.snapshot) throw new ServiceUnavailableException("As notícias ainda estão chegando.");
    return this.snapshot;
  }

  private async start(): Promise<void> {
    await this.restore();
    await this.round();
  }

  private async round(): Promise<void> {
    try {
      await this.collect();
      this.publish();
      await this.translateNew();
      await this.findPhotos();
      this.publish();
      await this.save();
    } catch (error) {
      this.logger.warn(`Notícias: ${reason(error)}`);
    }
    if (!this.stopped) this.timer = setTimeout(() => void this.round(), REFRESH_MS);
  }

  private async collect(): Promise<void> {
    const now = Date.now();
    await each(SOURCES, FEEDS_AT_ONCE, async (source) => {
      try {
        const xml = readXml(await this.http.getBuffer(source.url, { timeoutMs: 20_000, headers: HEADERS }));
        for (const article of parseFeed(xml, source, now, MAX_AGE)) this.keep(article);
      } catch (error) {
        this.logger.warn(`${source.name}: ${reason(error)}`);
      }
    });
    for (const [id, { at }] of this.articles) {
      if (now - at <= MAX_AGE) continue;
      this.articles.delete(id);
      this.failures.delete(id);
      this.pagesTried.delete(id);
    }
  }

  private keep(article: Article): void {
    const known = this.articles.get(article.id);
    const same = known?.title === article.title && known.summary === article.summary;
    this.articles.set(article.id, {
      ...article,
      // Feeds sem data ganhariam a hora de agora a cada leitura.
      at: known ? Math.min(known.at, article.at) : article.at,
      // A foto achada na página da matéria vale mais que a do feed.
      image: known && this.pagesTried.has(article.id) ? known.image : (article.image ?? known?.image),
      ...(same && known.translated && { translated: known.translated })
    });
  }

  private async translateNew(): Promise<void> {
    const byLang = new Map<string, Article[]>();
    for (const article of this.articles.values()) {
      const lang = this.sources.get(article.source)?.lang ?? "pt";
      if (!canTranslate(lang) || article.translated || (this.failures.get(article.id) ?? 0) >= MAX_FAILURES) continue;
      byLang.set(lang, [...(byLang.get(lang) ?? []), article]);
    }
    for (const [lang, articles] of byLang) {
      if (this.stopped) return;
      // Um texto por linha da fila: título e resumo de cada notícia, um atrás do outro.
      const texts = articles.flatMap(({ title, summary }) => (summary ? [title, summary] : [title]));
      const done: string[] = [];
      try {
        await translate(lang, texts, join(this.folder, "translation"), (_start, results) => void done.push(...results));
      } catch (error) {
        this.logger.warn(`Tradução (${lang}): ${reason(error)}`);
      }
      let index = 0;
      for (const article of articles) {
        const [title, summary] = [done[index], article.summary ? done[index + 1] : ""];
        index += article.summary ? 2 : 1;
        if (title && summary !== undefined) article.translated = { title, summary };
        // Só o lote que falhou conta como tentativa: os que vinham depois dele nem começaram.
        else if (index <= done.length + BATCH + 1) this.failures.set(article.id, (this.failures.get(article.id) ?? 0) + 1);
      }
      this.publish();
    }
  }

  private async findPhotos(): Promise<void> {
    const articles = [...this.articles.values()].filter(({ id }) => !this.pagesTried.has(id));
    const wanted = (this.snapshot?.stories ?? [])
      .filter(({ image }) => !image || isOriginalPhoto(image))
      .flatMap((story) => articles.find(({ url, image }) => (story.image ? image === story.image : url === story.reports[0]!.url)) ?? [])
      .slice(0, PAGES_PER_ROUND);
    await each(wanted, PAGES_AT_ONCE, async (article) => {
      this.pagesTried.add(article.id);
      try {
        const html = await this.http.getText(article.url, { timeoutMs: 12_000, headers: HEADERS });
        const image = isOriginalPhoto(article.image) ? lighterPhoto(html, article.image) : pageImage(html);
        const current = this.articles.get(article.id);
        // Sem versão leve, melhor a foto de outro jornal do que uma de vários MB.
        if (current && (image || isOriginalPhoto(current.image))) current.image = image;
      } catch {
        // Sem foto, a notícia aparece com o visual só de texto.
      }
    });
  }

  private publish(): void {
    const stories = buildStories([...this.articles.values()], this.sources, Date.now());
    if (stories.length > 0) this.snapshot = { updatedAt: Date.now(), stories };
  }

  /** Guardadas em disco: depois de uma atualização do site, a aba já abre cheia e nada é traduzido de novo. */
  private async save(): Promise<void> {
    const file = join(this.folder, "news.json");
    await mkdir(this.folder, { recursive: true });
    await writeFile(`${file}.tmp`, JSON.stringify([...this.articles.values()]));
    await rename(`${file}.tmp`, file);
  }

  private async restore(): Promise<void> {
    try {
      const saved = JSON.parse(await readFile(join(this.folder, "news.json"), "utf8")) as Article[];
      saved.filter(({ at, source }) => Date.now() - at < MAX_AGE && this.sources.has(source)).forEach((article) => this.articles.set(article.id, article));
      this.publish();
    } catch {
      // Primeira vez: ainda não há nada guardado.
    }
  }
}
