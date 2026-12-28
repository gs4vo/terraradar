import { normalize, placeOf, topicOf } from "./classify";
import { isNoise } from "./feed";
import { Article, Source, Story, Topic } from "./news.types";
import { WEAK_LANGS } from "./sources";

const HOUR = 3600_000;
const MAX_STORIES = 150;
/** Em dia de notícia enorme, um lugar só não pode tomar a aba inteira. */
const MAX_PER_PLACE = 14;
const MAX_REPORTS = 16;
/** Quanto duas manchetes precisam ter em comum para contar a mesma notícia (0 a 1). */
const SAME = 0.34;
const MAX_GAP = 30 * HOUR;

const STOP = new Set(
  "a o as os um uma uns umas de da do das dos em na no nas nos por para pela pelo pelas pelos com sem sob sobre entre ate apos antes depois contra e ou mas que se como quando onde quem qual quais porque ao aos sua seu suas seus mais menos muito ja nao sim foi ser sao era esta estao estava tem ter ha isso este esta esse essa ele ela eles elas diz dizem disse afirma anuncia nova novo novos novas ano anos dia dias pode podem vai vao faz fazer ainda tambem segundo durante desde cada todo toda todos todas dois duas tres mundo pais paises veja saiba entenda".split(" ")
);

const SYNONYMS: Record<string, string> = { eua: "estadosunidos", americano: "estadosunidos", americanos: "estadosunidos", americana: "estadosunidos", cubano: "cuba", cubanos: "cuba", cubana: "cuba", havana: "cuba", russo: "russia", russos: "russia", russa: "russia", ucraniano: "ucrania", kiev: "ucrania", israelense: "israel", israelenses: "israel", mortos: "morte", mortes: "morte", mortas: "morte", mata: "morte", matam: "morte", morrem: "morte", morre: "morte", palestinos: "palestina", misseis: "missil", chips: "chip" };

export function wordsOf(text: string): Set<string> {
  const words = normalize(text)
    .replace(/estados unidos/g, "eua")
    .match(/[a-z0-9]{2,}/g);
  return new Set((words ?? []).filter((word) => !STOP.has(word)).map((word) => SYNONYMS[word] ?? (word.length > 6 ? word.slice(0, 6) : word)));
}

interface Read {
  article: Article;
  source: Source;
  title: string;
  summary: string;
  head: Set<string>;
  body: Set<string>;
}

/** Palavras raras pesam mais: "Megaspeed" liga duas notícias, "presidente" não. */
function weigher(reads: Read[]): (word: string) => number {
  const seen = new Map<string, number>();
  for (const { head, body } of reads) for (const word of new Set([...head, ...body])) seen.set(word, (seen.get(word) ?? 0) + 1);
  return (word) => Math.log((reads.length + 1) / (seen.get(word) ?? 1));
}

function likeness(a: Read, b: Read, weight: (word: string) => number): number {
  const total = (words: Iterable<string>) => [...words].reduce((sum, word) => sum + weight(word), 0);
  const shared = [...a.head].filter((word) => b.head.has(word));
  const near = [...a.head].filter((word) => !b.head.has(word) && b.body.has(word)).concat([...b.head].filter((word) => !a.head.has(word) && a.body.has(word)));
  if (shared.length < 2) return 0;
  return (total(shared) + total(near) * 0.35) / Math.min(total(a.head), total(b.head), 1000) / (1 + Math.abs(a.head.size - b.head.size) * 0.03);
}

function group(reads: Read[]): Read[][] {
  const weight = weigher(reads);
  const groups: Read[][] = [];
  for (const read of [...reads].sort((a, b) => a.article.at - b.article.at)) {
    let best: { score: number; members: Read[] } | undefined;
    for (const members of groups) {
      const recent = members.filter(({ article }) => read.article.at - article.at < MAX_GAP);
      if (recent.length === 0) continue;
      // Parecida com uma só não basta: a média evita que uma corrente de notícias vire um assunto gigante.
      const scores = recent.map((other) => likeness(read, other, weight)).sort((a, b) => b - a);
      const score = scores[0]! * 0.6 + (scores.reduce((sum, value) => sum + value, 0) / scores.length) * 0.4;
      if (score >= SAME && score > (best?.score ?? 0)) best = { score, members };
    }
    if (best) best.members.push(read);
    else groups.push([read]);
  }
  return groups;
}

/** Quem escreve em português conta a história; a foto vem de preferência do mesmo jornal. */
const leading = (read: Read) => (read.source.lang === "pt" ? (read.source.european ? 3 : 0) : WEAK_LANGS.has(read.source.lang) ? 20 : 8) + (read.summary ? 0 : 6) + (read.article.image ? 0 : 2);

function toStory(members: Read[]): Story {
  const ordered = [...members].sort((a, b) => leading(a) - leading(b) || b.article.at - a.article.at);
  const lead = ordered[0]!;
  const photo = ordered.find(({ article }) => article.image);
  const oldest = members.reduce((first, read) => (read.article.at < first.article.at ? read : first));
  const place = placeOf(lead.title, lead.summary, lead.source);
  const main = topicOf(lead.article, lead.title, lead.summary, lead.source);
  const topics = [...new Set<Topic>([...(main ? [main] : []), ...(place === "Brasil" ? (["brasil"] as const) : [])])];
  // Do mesmo jornal fica só a versão mais nova.
  const reports = ordered.filter((read, index) => ordered.findIndex(({ source }) => source.name === read.source.name) === index);
  return {
    id: oldest.article.id,
    title: lead.title,
    summary: lead.summary,
    place,
    topics,
    at: Math.max(...members.map(({ article }) => article.at)),
    image: photo?.article.image,
    credit: photo?.source.name,
    reports: reports.slice(0, MAX_REPORTS).map(({ article, source, title, summary }) => ({
      source: source.name,
      country: source.country,
      lang: source.lang,
      title,
      summary,
      ...(source.lang !== "pt" && { original: article.title }),
      url: article.url,
      at: article.at,
      ...(article.text && { text: article.text })
    }))
  };
}

const score = (story: Story, now: number) =>
  Math.log2(1 + story.reports.length) * 3 - (now - story.at) / HOUR / 5 + (story.image ? 1 : 0) + (story.reports.some(({ lang }) => lang === "pt") ? 1.2 : 0) + (story.topics.includes("boas") ? 1.5 : 0);

/** A melhor primeiro, mas sem dois assuntos nem dois lugares iguais em seguida enquanto houver escolha. */
export function mix(stories: Story[], now: number): Story[] {
  const waiting = stories.map((story) => ({ story, score: score(story, now) })).sort((a, b) => b.score - a.score);
  const result: Story[] = [];
  while (waiting.length > 0) {
    const last = result.slice(-3);
    const penalty = ({ story }: { story: Story }) =>
      last.reduce((sum, previous, index) => {
        const nearness = (index + 1) / last.length;
        return sum + (story.place && previous.place === story.place ? 4 * nearness : 0) + (story.topics[0] && previous.topics[0] === story.topics[0] ? 2 * nearness : 0);
      }, 0);
    let best = 0;
    let bestScore = -Infinity;
    waiting.forEach((candidate, index) => {
      const value = candidate.score - penalty(candidate);
      if (value > bestScore) [best, bestScore] = [index, value];
    });
    result.push(waiting.splice(best, 1)[0]!.story);
  }
  return result;
}

export function buildStories(articles: Article[], sources: Map<string, Source>, now: number): Story[] {
  const reads = articles.flatMap((article): Read[] => {
    const source = sources.get(article.source);
    if (!source) return [];
    const { title, summary } = source.lang === "pt" ? article : (article.translated ?? { title: "", summary: "" });
    return title && !isNoise(title) ? [{ article, source, title, summary, head: wordsOf(title), body: wordsOf(summary) }] : [];
  });
  const stories = group(reads)
    .filter((members) => members.some(({ source }) => source.lang === "pt" || source.solo) || new Set(members.filter(({ source }) => !WEAK_LANGS.has(source.lang)).map(({ source }) => source.name)).size > 1)
    .map(toStory)
    .sort((a, b) => score(b, now) - score(a, now));
  const perPlace = new Map<string, number>();
  const chosen = stories.filter(({ place }) => {
    if (!place || place === "Brasil") return true;
    const count = (perPlace.get(place) ?? 0) + 1;
    perPlace.set(place, count);
    return count <= MAX_PER_PLACE;
  });
  return mix(chosen.slice(0, MAX_STORIES), now);
}
