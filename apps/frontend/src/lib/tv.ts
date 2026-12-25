import { Camera } from "./cameras";
import { kmBetween } from "./nearby";
import { Place } from "./sphere";

export type TvKind = "news" | "music" | "kids" | "sports" | "culture" | "religious" | "legislative";

export interface TvChannel {
  id: string;
  name: string;
  /** Vazio quando só se sabe o país. */
  city?: string;
  /** Código de duas letras. */
  country: string;
  language?: string;
  kind?: TvKind;
  latitude: number;
  longitude: number;
  /** Sinal ao vivo do servidor da emissora, ou de quem ela contrata para transmitir. */
  stream: string;
  /** Site oficial. */
  url: string;
}

export type TvFilter = "all" | "BR" | TvKind;

export const TV_FILTERS: Array<[TvFilter, string]> = [
  ["all", "Todos"],
  ["BR", "Brasil"],
  ["news", "Notícias"],
  ["music", "Música"],
  ["culture", "Cultura e educação"],
  ["kids", "Infantil"],
  ["sports", "Esportes"],
  ["religious", "Religião"],
  ["legislative", "Política ao vivo"]
];

/**
 * Canais que as emissoras abrem de graça na internet. Só entra sinal que sai do domínio da própria
 * emissora ou que o site oficial dela usa. A lista é grande: só é baixada quando se abre a TV.
 * `npm run tv` confere quais continuam no ar. Se uma emissora pedir para sair, basta apagar a linha dela.
 */
export const loadChannels = async (): Promise<TvChannel[]> => (await import("./tv.json")).default as TvChannel[];

const countries = new Intl.DisplayNames("pt-BR", { type: "region", fallback: "code" });
export const countryOf = ({ country }: TvChannel) => countries.of(country) ?? country;
export const placeOf = (channel: TvChannel) => [channel.city, countryOf(channel)].filter(Boolean).join(", ");

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Os canais de um filtro que combinam com a busca por nome, lugar ou língua: Brasil primeiro, depois por país. */
export function find(channels: TvChannel[], filter: TvFilter, search = ""): TvChannel[] {
  const words = plain(search).split(/\s+/).filter(Boolean);
  return channels
    .filter((channel) => filter === "all" || (filter === "BR" ? channel.country === "BR" : channel.kind === filter))
    .map((channel) => ({ channel, country: countryOf(channel), text: plain(`${channel.name} ${placeOf(channel)} ${channel.language ?? ""}`) }))
    .filter(({ text }) => words.every((word) => text.includes(word)))
    .sort((a, b) => Number(b.channel.country === "BR") - Number(a.channel.country === "BR") || a.country.localeCompare(b.country, "pt-BR"))
    .map(({ channel }) => channel);
}

/** Para o mapa, um canal é um ponto como o das câmeras. */
export const asPoint = (channel: TvChannel): Camera => ({
  id: channel.id,
  title: channel.name,
  place: placeOf(channel),
  latitude: channel.latitude,
  longitude: channel.longitude,
  url: channel.url,
  live: true,
  player: "",
  credit: channel.name,
  icon: "tv"
});

/** Sorteia primeiro o país: senão quase sempre sairiam os que têm mais canais. */
export function surpriseChannel(channels: TvChannel[], current?: string, random = Math.random): TvChannel | undefined {
  const others = channels.filter(({ id }) => id !== current);
  const names = [...new Set(others.map(({ country }) => country))];
  const country = names[Math.floor(random() * names.length)];
  const options = others.filter((channel) => channel.country === country);
  return options[Math.floor(random() * options.length)];
}

/** Os canais do país do lugar, do mais perto para o mais longe. */
export const channelsFrom = (channels: TvChannel[] | undefined, country: string | undefined, place: Place) =>
  (channels ?? []).filter((channel) => channel.country === country).sort((a, b) => kmBetween(place, a) - kmBetween(place, b));
