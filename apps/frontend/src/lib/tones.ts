import type { CSSProperties } from "react";

/** Pares de cores escolhidos a dedo: um sorteio livre cairia muito em verde. */
const PAIRS = [[212, 236], [338, 286], [18, 344], [262, 226], [188, 216], [36, 8], [300, 252], [168, 200], [352, 318], [230, 274]] as const;

/** A mesma palavra dá sempre as mesmas cores, usadas no CSS como --a e --b. */
export function toneOf(text: string): CSSProperties {
  const [a, b] = PAIRS[[...text].reduce((sum, letter) => (sum * 33 + letter.codePointAt(0)!) >>> 0, 5381) % PAIRS.length]!;
  return { "--a": a, "--b": b } as CSSProperties;
}
