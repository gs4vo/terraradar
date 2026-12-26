/** O que uma rádio diz que está tocando. */
export interface Song {
  /** Código da rádio na lista de rádios. */
  id: string;
  title: string;
  artist: string;
  at: number;
}

const NOT_SONGS = /https?:|www\.|\.com|\bspot\b|advert|publicidad|commercial|jingle|unknown|desconhecid|whatsapp|\bnews\b|@|\d{4,}/i;
const clean = (text: string) => text.replace(/\s+/g, " ").replace(/^[\s\-–—~*]+|[\s\-–—~*]+$/g, "").trim();
const shouting = (text: string) => text.length > 4 && text === text.toUpperCase() && /[A-Z]/.test(text);
const calm = (text: string) => (shouting(text) ? text.toLowerCase().replace(/(^|[\s(\-/.&])\p{L}/gu, (letter) => letter.toUpperCase()) : text);

/** "StreamTitle='Artista - Música';" é como as rádios mandam o nome, no meio do som. Conversa e propaganda ficam de fora. */
export function readSong(metadata: Buffer, station: string): Pick<Song, "title" | "artist"> | undefined {
  const utf8 = metadata.toString("utf8");
  // Rádios antigas mandam os acentos no formato antigo.
  const text = utf8.includes("\ufffd") ? metadata.toString("latin1") : utf8;
  const raw = /StreamTitle='(.*?)';/s.exec(text)?.[1];
  const parts = raw?.split(/ [-–] /).map(clean) ?? [];
  const [artist, title] = parts;
  if (parts.length < 2 || parts.length > 3 || !artist || !title || artist.length < 2 || title.length < 2) return undefined;
  const name = station.toLowerCase();
  if (artist.length > 60 || title.length > 70 || NOT_SONGS.test(raw!) || /[<>{}\p{Cc}]/u.test(raw!)) return undefined;
  if (name.includes(artist.toLowerCase()) || name.includes(title.toLowerCase()) || artist.toLowerCase() === title.toLowerCase()) return undefined;
  return { artist: calm(artist), title: calm(title) };
}

/** Poucas rádios por país, das mais ouvidas para as menos, para o mundo inteiro aparecer. */
export function spread<T extends { country: string }>(stations: T[], perCountry: number, most: number): T[] {
  const taken = new Map<string, number>();
  const chosen = stations.filter(({ country }) => {
    const count = taken.get(country) ?? 0;
    taken.set(country, count + 1);
    return count < perCountry;
  });
  return chosen.slice(0, most);
}
