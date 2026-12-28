export type Topic = "brasil" | "politica" | "economia" | "ciencia" | "esporte" | "cultura" | "natureza" | "boas";

export interface Source {
  id: string;
  name: string;
  /** País do jornal. */
  country: string;
  lang: string;
  url: string;
  /** Quantas notícias entram, das mais novas. */
  limit?: number;
  /** Assunto do endereço inteiro, quando ele só fala disso. */
  topic?: Topic;
  /** Escreve no português de Portugal: conta a história só se nenhum brasileiro a deu. */
  european?: boolean;
  /** Cobre o Brasil: sem outro país no texto, a notícia é daqui. */
  domestic?: boolean;
  /** Endereços que não interessam, como o noticiário só de uma cidade. */
  skip?: RegExp;
  /** Em outra língua, só entra sozinho o que tem interesse fora do país do jornal. */
  solo?: boolean;
  /** Deixa republicar a matéria inteira, com crédito. */
  republish?: boolean;
}

export interface Article {
  id: string;
  source: string;
  url: string;
  at: number;
  title: string;
  summary: string;
  image?: string;
  tags: string[];
  /** Só nas fontes que permitem republicar. */
  text?: string[];
  /** Preenchido quando a tradução fica pronta. */
  translated?: { title: string; summary: string };
}

export interface StoryReport {
  source: string;
  country: string;
  lang: string;
  title: string;
  summary: string;
  /** Título na língua do jornal, quando foi traduzido. */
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
  /** Jornal que publicou a foto. */
  credit?: string;
  reports: StoryReport[];
}

export interface NewsSnapshot {
  updatedAt: number;
  stories: Story[];
}
