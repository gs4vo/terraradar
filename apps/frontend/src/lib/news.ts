export type Topic = "brasil" | "politica" | "economia" | "ciencia" | "esporte" | "cultura" | "natureza" | "boas";

export interface StoryReport {
  source: string;
  country: string;
  lang: string;
  title: string;
  summary: string;
  original?: string;
  url: string;
  at: number;
  text?: string[];
}

export interface Story {
  id: string;
  title: string;
  summary: string;
  place?: string;
  topics: Topic[];
  at: number;
  image?: string;
  credit?: string;
  reports: StoryReport[];
}

export interface NewsSnapshot {
  updatedAt: number;
  stories: Story[];
}

export type Filter = Topic | "tudo" | "salvas";

export const FILTERS: Array<[Filter, string]> = [
  ["tudo", "Tudo"],
  ["brasil", "Brasil"],
  ["politica", "Política e conflitos"],
  ["economia", "Economia"],
  ["ciencia", "Ciência e tecnologia"],
  ["esporte", "Esporte"],
  ["cultura", "Cultura"],
  ["natureza", "Natureza"],
  ["boas", "Boas notícias"],
  ["salvas", "Salvas"]
];

export const LANGUAGES: Record<string, string> = {
  en: "inglês",
  es: "espanhol",
  fr: "francês",
  it: "italiano",
  de: "alemão",
  nl: "holandês",
  no: "norueguês",
  sv: "sueco",
  fi: "finlandês",
  ro: "romeno",
  ru: "russo",
  ar: "árabe",
  hi: "hindi"
};

const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function ago(at: number, now: number): string {
  const minutes = Math.max(1, Math.round((now - at) / 60_000));
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `há ${hours} h` : "ontem";
}

/** As que a pessoa ainda não viu vêm primeiro; dentro de cada parte, vale a ordem do servidor. */
export const unseenFirst = (stories: Story[], seen: ReadonlySet<string>): Story[] => [
  ...stories.filter(({ id }) => !seen.has(id)),
  ...stories.filter(({ id }) => seen.has(id))
];

/** Primeiro as que falam do que foi procurado no título ou no lugar; depois as que só citam. */
export function searchStories(stories: Story[], query: string): Story[] {
  const wanted = plain(query.trim());
  const about = (story: Story) => plain(`${story.title} ${story.place ?? ""}`).includes(wanted);
  const cites = (story: Story) =>
    plain([story.summary, ...story.reports.flatMap((report) => [report.title, report.summary, report.original ?? "", report.source, report.country])].join(" ")).includes(wanted);
  return [...stories.filter(about), ...stories.filter((story) => !about(story) && cites(story))];
}
