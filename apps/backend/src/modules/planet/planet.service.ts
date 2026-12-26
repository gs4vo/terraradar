import { Injectable } from "@nestjs/common";
import { CacheService } from "../../common/cache/cache.service";
import { HttpClientService } from "../../common/http/http-client.service";
import { Buoy, CAMERAS_URL, READINGS_URL, toBuoys } from "./buoys";
import { byTitle, Curiosity, isAdult, MAIN_PAGES_URL, pagesUrl, toMainPages, TopArticles, topUrl, toTop } from "./curiosity";
import { asteroidsUrl, fireballsUrl, SpaceRocks, toAsteroids, toFireballs } from "./space";

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const SHOWN = 5;
const POLITE = { headers: { "User-Agent": "TerraRadar/1.0" }, timeoutMs: 15_000 };

/** O que só é buscado quando alguém pede: fotos do oceano, pedras do espaço e as curiosidades de cada país. */
@Injectable()
export class PlanetService {
  constructor(
    private readonly http: HttpClientService,
    private readonly cache: CacheService
  ) {}

  getBuoys(): Promise<Buoy[]> {
    return this.cache.staleWhileRevalidate("buoys:v1", 10 * MINUTE, 6 * HOUR, async () => {
      const [cameras, table] = await Promise.all([
        this.http.getJson<unknown>(CAMERAS_URL, POLITE),
        // Sem as medições, as fotos já valem a visita.
        this.http.getText(READINGS_URL, POLITE).catch(() => "")
      ]);
      const buoys = toBuoys(cameras, table, Date.now());
      if (buoys.length === 0) throw new Error("Nenhuma boia com foto recente");
      return buoys;
    });
  }

  getSpace(): Promise<SpaceRocks> {
    return this.cache.staleWhileRevalidate("space:v1", 3 * HOUR, 2 * DAY, async () => {
      const now = Date.now();
      // A NASA pede uma consulta por vez.
      const asteroids = toAsteroids(await this.http.getJson<unknown>(asteroidsUrl(now), POLITE));
      return { asteroids, fireballs: toFireballs(await this.http.getJson<unknown>(fireballsUrl(now), POLITE)) };
    });
  }

  getCuriosity(country: string): Promise<Curiosity> {
    return this.cache.staleWhileRevalidate(`curiosity:v1:${country}`, 6 * HOUR, 2 * DAY, async () => {
      const mainPages = await this.cache.staleWhileRevalidate("curiosity:main", 30 * DAY, 60 * DAY, async () => toMainPages(await this.http.getJson<unknown>(MAIN_PAGES_URL, POLITE)));
      // A contagem de um dia sai no dia seguinte, às vezes com atraso. Alguns países nunca aparecem.
      for (const ago of [1, 2, 3]) {
        const date = new Date(Date.now() - ago * DAY * 1000).toISOString().slice(0, 10);
        const answer = await this.http.getJson<unknown>(topUrl(country, date), POLITE).catch(() => undefined);
        const top = toTop(answer, mainPages);
        if (top) return { country, date, articles: await this.inPortuguese(top) };
      }
      return { country, articles: [] };
    });
  }

  private async inPortuguese({ project, titles }: TopArticles): Promise<Curiosity["articles"]> {
    const ask = async (from: string, list: string[], what: { language: string } | "description") =>
      list.length === 0 ? new Map<string, { translated?: string; about?: string }>() : byTitle(await this.http.getJson<unknown>(pagesUrl(from, list, what), POLITE).catch(() => undefined));
    const local = project === "pt.wikipedia";
    const names = local ? new Map(titles.map((title) => [title, { translated: title }])) : await ask(project, titles, { language: "pt" });
    const missing = titles.filter((title) => !names.get(title)?.translated);
    const english = project === "en.wikipedia" ? new Map<string, { translated?: string }>() : await ask(project, missing, { language: "en" });
    const shown = titles
      .map((title) => {
        const name = names.get(title)?.translated;
        const other = english.get(title)?.translated;
        return { title: name ?? other ?? title, portuguese: name !== undefined, url: `https://${name ? "pt" : project.split(".")[0]}.wikipedia.org/wiki/${encodeURIComponent((name ?? title).replaceAll(" ", "_"))}` };
      })
      .filter(({ title }) => !isAdult(title))
      .slice(0, SHOWN);
    const about = await ask("pt.wikipedia", shown.filter(({ portuguese }) => portuguese).map(({ title }) => title), "description");
    return shown.map(({ title, url, portuguese }) => ({ title, url, about: portuguese ? about.get(title)?.about : undefined }));
  }
}
