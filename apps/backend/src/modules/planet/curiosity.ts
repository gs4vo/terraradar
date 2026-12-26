import { isRecord } from "../../common/utils/records";

export interface Curiosity {
  country: string;
  /** O dia contado, como 2026-12-24. */
  date?: string;
  articles: Array<{ title: string; about?: string; url: string }>;
}

export interface TopArticles {
  project: string;
  titles: string[];
}

export const topUrl = (country: string, date: string) =>
  `https://wikimedia.org/api/rest_v1/metrics/pageviews/top-per-country/${country}/all-access/${date.replaceAll("-", "/")}`;
/** O nome da página inicial em cada língua. */
export const MAIN_PAGES_URL = "https://www.wikidata.org/w/api.php?action=wbgetentities&ids=Q5296&props=sitelinks&format=json";

const WIKIPEDIA = /^[a-z-]{2,12}\.wikipedia$/;
const ADULT = /porn|xxx|xnxx|xvideos|xhamster|hentai|onlyfans|erótic|erotic|masturba|\bsex|nudez|\bnude|p[eê]nis\b|vagina|estupro|\brape\b/i;
export const isAdult = (text: string) => ADULT.test(text);

export function toMainPages(answer: unknown): Record<string, string> {
  const entity = isRecord(answer) && isRecord(answer.entities) ? answer.entities.Q5296 : undefined;
  const links = isRecord(entity) && isRecord(entity.sitelinks) ? entity.sitelinks : {};
  return Object.fromEntries(Object.entries(links).flatMap(([site, link]) => (site.endsWith("wiki") && isRecord(link) ? [[site, String(link.title)]] : [])));
}

/** Os artigos mais lidos na língua mais usada do país, sem páginas de serviço. */
export function toTop(answer: unknown, mainPages: Record<string, string>): TopArticles | undefined {
  const [day] = isRecord(answer) && Array.isArray(answer.items) ? (answer.items as unknown[]) : [];
  if (!isRecord(day) || !Array.isArray(day.articles)) return undefined;
  const byProject = new Map<string, { views: number; titles: string[] }>();
  for (const row of day.articles.filter(isRecord)) {
    const project = String(row.project);
    const raw = String(row.article);
    // "Especial:Pesquisar" é página de serviço; "Avengers:_Doomsday" é um filme.
    if (!WIKIPEDIA.test(project) || /:(?!_)/.test(raw)) continue;
    const title = raw.replaceAll("_", " ");
    if (title === "Main Page" || title === mainPages[`${project.split(".")[0]!.replaceAll("-", "_")}wiki`] || isAdult(title)) continue;
    const entry = byProject.get(project) ?? { views: 0, titles: [] };
    entry.views += Number(row.views_ceil) || 0;
    entry.titles.push(title);
    byProject.set(project, entry);
  }
  const [best] = [...byProject].sort(([, a], [, b]) => b.views - a.views);
  return best && { project: best[0], titles: best[1].titles.slice(0, 14) };
}

/** Pergunta à Wikipédia o nome dos artigos em outra língua, ou a descrição curta de cada um. */
export const pagesUrl = (project: string, titles: string[], ask: { language: string } | "description") =>
  `https://${project}.org/w/api.php?${new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    redirects: "1",
    titles: titles.join("|"),
    ...(ask === "description" ? { prop: "description" } : { prop: "langlinks", lllang: ask.language, lllimit: "50" })
  })}`;

/** O que a Wikipédia respondeu, pelo título que foi perguntado. */
export function byTitle(answer: unknown): Map<string, { translated?: string; about?: string }> {
  const query = isRecord(answer) && isRecord(answer.query) ? answer.query : {};
  const list = (value: unknown) => (Array.isArray(value) ? value.filter(isRecord) : []);
  const found = new Map(
    list(query.pages).map((page) => [
      String(page.title),
      { translated: list(page.langlinks).map((link) => String(link.title))[0], about: typeof page.description === "string" ? page.description : undefined }
    ])
  );
  for (const { from, to } of [...list(query.redirects), ...list(query.normalized)]) {
    const page = found.get(String(to));
    if (page) found.set(String(from), page);
  }
  return found;
}
