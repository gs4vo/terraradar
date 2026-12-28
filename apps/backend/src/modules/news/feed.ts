import { createHash } from "node:crypto";
import { Article, Source } from "./news.types";

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", laquo: "«", raquo: "»" };

export const decode = (text: string): string =>
  text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole, code: string) => {
    if (code[0] !== "#") return NAMED[code.toLowerCase()] ?? whole;
    const point = code[1]?.toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : "";
  });

const unwrap = (text: string) => (text.includes("<![CDATA[") ? text.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1") : decode(text)).trim();

const field = (item: string, name: string): string => {
  const match = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(item);
  return match ? unwrap(match[1]!) : "";
};

/** Texto puro: sem marcação, sem legenda de foto e sem o "leia mais" que alguns jornais colam no fim. */
export const plain = (html: string): string =>
  decode(
    html
      .replace(/<(figure|script|style|h\d)\b[\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\s*\/?>|<\/p>/gi, " ")
      .replace(/<[^>]+>/g, "")
  )
    .replace(/\s+/g, " ")
    .replace(/\s*(O post .+ apareceu primeiro em .+|The post .+ appeared first on .+|(Leia mais|Continue reading|Lire la suite|Leer más)\W*)$/i, "")
    .replace(/^(Súmate( aquí)?|Únete) al canal de WhatsApp de Cooperativa( Deportes)?\W*/i, "")
    .trim();

/** Corta no fim de uma frase; se a primeira for longa demais, no fim de uma palavra. */
export function shorten(text: string, max = 280): string {
  if (text.length <= max) return text;
  const head = text.slice(0, max);
  const end = Math.max(...[". ", "! ", "? ", "। ", "؟ "].map((mark) => head.lastIndexOf(mark)));
  return end > max * 0.35 ? head.slice(0, end + 1) : `${head.slice(0, head.lastIndexOf(" ")).replace(/[,;:\s]+$/, "")}…`;
}

const LOGO = /default_|logo|placeholder|\.svg|\/ebc\.(png|gif)|1x1|pixel/i;

/** Uns jornais mandam uma miniatura, outros a foto original de vários MB: pede a do tamanho de uma tela de celular. */
const SIZES: Array<[RegExp, string]> = [
  [/(ichef\.bbci\.co\.uk\/(?:ace\/\w+|news))\/\d+\//, "$1/800/"],
  [/(cnnbrasil\.com\.br\/.+\?w)=\d+/, "$1=900"],
  [/(cdn-images\.rtp\.pt\/.+\?w)=\d+&q=\d+/, "$1=900&q=70"],
  [/(imagenes\.elpais\.com\/resizer\/v2\/[^?]+\?auth=\w+)$/, "$1&width=980"],
  [/(aljazeera\.com\/.+\?resize)=.+$/, "$1=1000%2C750"],
  [/(npr\.brightspotcdn\.com\/.+\/resize)\/\d+x\d+!?\//, "$1/1100/"]
];

const fitted = (url: string) => SIZES.reduce((result, [from, to]) => result.replace(from, to), url);

export function cleanImage(url: string | undefined): string | undefined {
  if (!url) return undefined;
  const address = decode(url).trim().replace(/^\/\//, "https://").replace(/^http:/, "https:");
  return URL.canParse(address) && address.startsWith("https://") && !LOGO.test(address) ? fitted(address) : undefined;
}

function findImage(item: string): string | undefined {
  const media = [...item.matchAll(/<(?:media:content|media:thumbnail|enclosure)\b([^>]*)>/g)].flatMap(([, attributes]) => {
    const url = /\burl=["']([^"']+)/.exec(attributes!)?.[1];
    const type = /\b(?:type|medium)=["']([^"']+)/.exec(attributes!)?.[1] ?? "image";
    return url && type.startsWith("image") && !/\.(mp3|mp4|m3u8)\b/.test(url) ? [{ url, width: Number(/\bwidth=["'](\d+)/.exec(attributes!)?.[1] ?? 0) }] : [];
  });
  const wide = media.filter(({ width }) => width >= 600).sort((a, b) => a.width - b.width);
  const own = field(item, "imagem-destaque");
  const inline = /<img\b[^>]*?\bsrc=["']([^"']+)/.exec(unwrap(item.replace(/<title[\s\S]*?<\/title>/, "")))?.[1];
  return [own, wide[0]?.url, media.at(-1)?.url, inline].map(cleanImage).find(Boolean);
}

/** Sem isto, um link com e sem o código de campanha viraria duas notícias. */
export function cleanUrl(raw: string): string | undefined {
  if (!URL.canParse(raw)) return undefined;
  const url = new URL(raw);
  if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
  for (const key of [...url.searchParams.keys()]) if (/^(utm_|at_|maca$|xtor$|ref$|cmp$|traffic_source$)/i.test(key)) url.searchParams.delete(key);
  url.hash = "";
  return url.href;
}

/** Reuters, Lusa e outras agências parceiras não liberam a republicação. */
const RESERVED = /Reuters|Lusa|Xinhua|Télam|EFE\b|AFP|proibida a reprodu/i;

function paragraphs(html: string): string[] | undefined {
  if (RESERVED.test(html)) return undefined;
  const list = html
    .replace(/<\/?strong>/gi, "")
    .split(/<\/p>|<br\s*\/?>\s*<br\s*\/?>|<\/h\d>|<p\b[^>]*>/i)
    .map(plain)
    .filter((line) => line.length > 25 && !/^(>>|Logo |Leia )/.test(line));
  return list.length >= 3 ? list : undefined;
}

const NOISE = new RegExp(
  [
    "hor[óo]scopo|mega-?sena|lotof[áa]cil|quina\\b.*resultado|cupom|cupons|palpite|black friday|quiz\\b|wordle|crossword|sudoku|newsletter|podcast",
    "em promoç|promoção|(ofertas|descontos)\\b.*(aproveit|dia|imperd)|prov[ée]rbio|fil[óo]sofo:|filosofo:|proverb|calend[áa]rio (mensal|\\d)|calendario (mensual|\\d)|significado de cada|mais vistas",
    "onde assistir|quando e onde|d[óo]nde ver|resum[ãa]o|not[íi]cias do dia|o essencial\\.|retrospectiva|na hist[óo]ria, \\d|in history, |frases de|taxas dos DIs|grãos recuam|\\bFAQ\\b",
    "^\\W*(editorial|opini[ãa]o|opinion|an[áa]lise|analysis|analyysi|coment[áa]rio|commentary|assista|v[íi]deo|watch|video|fotos?|em fotos|imagens|as imagens|infogr[áa]fico)\\b"
  ].join("|"),
  "i"
);

/** Vale também para o título já traduzido. */
export const isNoise = (title: string): boolean => NOISE.test(title);

/** Cobertura minuto a minuto: o título muda o dia todo e não conta uma notícia. */
const LIVE = /\ben vivo\b|\blive\b|live-?blog|\ben direct\b|\bdiretta\b|minuto a minuto/i;

export function parseFeed(xml: string, source: Source, now: number, maxAge: number): Article[] {
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/g) ?? [];
  const seen = new Set<string>();
  return items
    .flatMap((item): Article[] => {
      const title = plain(field(item, "title"));
      const url = cleanUrl(field(item, "link") || field(item, "guid"));
      if (!url || title.length < 15 || seen.has(url) || isNoise(title) || LIVE.test(title) || source.skip?.test(url)) return [];
      seen.add(url);
      const date = Date.parse(field(item, "pubDate") || field(item, "dc:date"));
      const at = Number.isNaN(date) ? now : Math.min(date, now);
      if (now - at > maxAge) return [];
      const body = field(item, "description");
      const summary = [field(item, "atom:subtitle"), body, field(item, "content:encoded")].map(plain).find((text) => text.length > 40) ?? "";
      const text = source.republish ? paragraphs(body) : undefined;
      return [
        {
          id: createHash("sha1").update(url).digest("base64url").slice(0, 12),
          source: source.id,
          url,
          at,
          title: title.slice(0, 220),
          summary: summary === title ? "" : shorten(summary),
          image: findImage(item),
          tags: [...item.matchAll(/<category[^>]*>([\s\S]*?)<\/category>|<dc:subject>([\s\S]*?)<\/dc:subject>/g)].map((match) => plain(unwrap(match[1] ?? match[2]!))).slice(0, 8),
          ...(text && { text })
        }
      ];
    })
    .sort((a, b) => b.at - a.at)
    .slice(0, source.limit ?? (source.lang === "pt" ? 25 : 12));
}

/** Foto que o jornal indica para quem compartilha a página. */
export function pageImage(html: string): string | undefined {
  const tag = /<meta\b[^>]*\b(?:property|name)=["']og:image["'][^>]*>/i.exec(html)?.[0];
  return cleanImage(tag && /\bcontent=["']([^"']+)/.exec(tag)?.[1]);
}

const GLOBO_ORIGINAL = /glbimg\.com\/[\w=-]+\/(i\.s3\.glbimg\.com\/v1\/.+)$/;

/** g1 e ge só mandam a foto original; os tamanhos menores têm um código que só a página da matéria traz. */
export const isOriginalPhoto = (image: string | undefined): image is string => GLOBO_ORIGINAL.test(image ?? "");

export function lighterPhoto(html: string, original: string): string | undefined {
  const path = GLOBO_ORIGINAL.exec(original)?.[1];
  if (!path) return undefined;
  const sizes = [...html.matchAll(/https:\/\/s2-[\w-]+\.glbimg\.com\/[^"'\s<>\\]+/g)]
    .map(([url]) => ({ url: decode(url).replace(/,$/, ""), width: Number(/\/(\d+)x\d+\//.exec(url)?.[1] ?? 0) }))
    .filter(({ url, width }) => url.endsWith(path) && width >= 600 && width <= 1400);
  sizes.sort((a, b) => a.width - b.width);
  const shared = pageImage(html);
  const sharedWidth = Number(/\/(\d+)x\d+\//.exec(shared ?? "")?.[1] ?? Infinity);
  return cleanImage((sizes.find(({ width }) => width >= 900) ?? sizes.at(-1))?.url) ?? (sharedWidth <= 1400 ? shared : undefined);
}
