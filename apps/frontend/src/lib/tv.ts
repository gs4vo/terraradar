import { Camera } from "./cameras";
import list from "./tv.json";

export interface TvChannel {
  id: string;
  name: string;
  place: string;
  country: string;
  language: string;
  latitude: number;
  longitude: number;
  /** Sinal ao vivo do próprio servidor da emissora. */
  stream: string;
  /** Página oficial. */
  url: string;
}

/**
 * Emissoras públicas ou abertas que transmitem de graça na internet, sempre pelo endereço delas.
 * Duas da mesma cidade ficam um pouco afastadas no mapa. `npm run tv` confere se continuam no ar.
 * Se uma emissora pedir para sair, basta apagar a linha dela em tv.json.
 */
export const CHANNELS: TvChannel[] = list;

/** Primeiro as do Brasil, depois as de línguas mais fáceis para quem fala português. */
const ORDER = ["português", "espanhol", "inglês", "francês"];
const rank = ({ country, language }: TvChannel) => (country === "BR" ? -1 : ORDER.includes(language) ? ORDER.indexOf(language) : ORDER.length);
export const LISTED = [...CHANNELS].sort((a, b) => rank(a) - rank(b));

/** Para o mapa, um canal é um ponto como o das câmeras. */
export const asPoint = ({ id, name, place, latitude, longitude, url }: TvChannel): Camera => ({
  id, title: name, place, latitude, longitude, url, live: true, player: "", credit: name, icon: "tv"
});

export function surpriseChannel(current?: string, random = Math.random()): TvChannel {
  const others = CHANNELS.filter(({ id }) => id !== current);
  return others[Math.floor(random * others.length)]!;
}
