/** Conserta o que o tradutor erra sempre do mesmo jeito. */

const LABOUR = /\b(workers?|unions?|labou?r|walkout|nurses?|doctors|teachers|pilots|drivers|staff|wages?|pay|general strike|hunger strike|strikers?)\b/i;

/** Em inglês, "strike" é ataque e também greve. Sem trabalhadores na frase, é ataque. */
export function fixEnglish(text: string): string {
  const fixed = LABOUR.test(text)
    ? text
    : text
        .replace(/\bairstrike(s?)\b/gi, "air attack$1")
        .replace(/\b(a|the|this|that|one|air|precision|missile|drone|military|US|U\.S\.|American|Russian|Israeli|Ukrainian|new|fresh|further|more|deadly|by|after|of|from|in|with) strike(s?)\b/gi, "$1 attack$2")
        .replace(/\bstrikes (on|against|in|kill|hit|near)\b/gi, "attacks $1")
        .replace(/\bstrike (on|against)\b/gi, "attack $1")
        .replace(/\bstrike(s?)\b(?! (a |an |the )?(deal|balance|blow|gold|chord|agreement))/g, "attack$1")
        .replace(/\b(has|have|had) struck\b/gi, "$1 attacked")
        .replace(/\bstruck\b/gi, "hit");
  return fixed
    .replace(/\bto charge (?=[A-Z])/g, "to prosecute ")
    .replace(/\bcrowd crush\b/gi, "stampede")
    .replace(/\bfeared dead\b/gi, "possibly dead")
    .replace(/\bAI\b/g, "artificial intelligence");
}

const SWAPS: Array<[RegExp, string]> = [
  [/\bIa\b(?=[\s,.;:)]|$)/g, "IA"],
  [/(\d) ?oC\b/g, "$1 °C"],
  [/\bCingapura\b/g, "Singapura"],
  [/\bconcerto(s?)\b/g, "show$1"],
  [/\besmagamento\b/g, "tumulto"],
  [/\bGolo(s?)\b/g, "Gol$1"],
  [/\bgolo(s?)\b/g, "gol$1"],
  [/\bequipa(s?)\b/g, "equipe$1"],
  [/\bautocarro(s?)\b/g, "ônibus"],
  [/\bcomboio(s?)\b(?= de alta velocidade)/g, "trem"],
  [/\bcalendarizad/g, "programad"],
  [/\bZelenskyy\b/g, "Zelensky"]
];

export const fixPortuguese = (text: string): string => SWAPS.reduce((result, [from, to]) => result.replace(from, to), text.replace(/\s+([,.;:!?])/g, "$1").trim());
