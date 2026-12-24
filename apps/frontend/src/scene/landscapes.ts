import { City } from "../lib/types";

/**
 * Paisagens em SVG com 400 unidades de largura e o chão em y = 0 (para cima é negativo).
 * Só números e textos daqui entram na marcação: nada vindo da rede.
 */
export type LandscapeId =
  | "sao-paulo"
  | "rio"
  | "brasilia"
  | "salvador"
  | "fortaleza"
  | "belo-horizonte"
  | "manaus"
  | "curitiba"
  | "recife"
  | "porto-alegre"
  | "florianopolis"
  | "metropole"
  | "metropole-praia"
  | "praia"
  | "metropole-porto"
  | "porto"
  | "serra"
  | "interior";

const LANDMARKS: Array<[LandscapeId, number, number]> = [
  ["sao-paulo", -23.55, -46.63],
  ["rio", -22.91, -43.2],
  ["brasilia", -15.79, -47.9],
  ["salvador", -12.97, -38.48],
  ["fortaleza", -3.74, -38.53],
  ["belo-horizonte", -19.92, -43.94],
  ["manaus", -3.1, -60.02],
  ["curitiba", -25.43, -49.27],
  ["recife", -8.05, -34.9],
  ["porto-alegre", -30.03, -51.2],
  ["florianopolis", -27.6, -48.52]
];

export function pickLandscape(city: City, place: { coastal: boolean; elevation: number }): LandscapeId {
  const landmark = LANDMARKS.find(
    ([, latitude, longitude]) => Math.hypot(city.latitude - latitude, city.longitude - longitude) < 0.16
  );
  if (landmark) return landmark[0];

  const population = city.population ?? 0;
  if (place.coastal) {
    const big = population >= 700_000;
    // Palmeira só onde faz calor.
    if (Math.abs(city.latitude) > 36) return big ? "metropole-porto" : "porto";
    return big ? "metropole-praia" : "praia";
  }
  if (population >= 350_000) return "metropole";
  return place.elevation >= 800 ? "serra" : "interior";
}

/** Gerador com semente: a mesma cidade sempre tem o mesmo desenho. */
export function random(seed: number): () => number {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

type Tone = "far" | "near";

function blocks(tone: Tone, seed: number, from: number, to: number, low: number, high: number, windows = false): string {
  const next = random(seed);
  let markup = "";
  let x = from;
  while (x < to) {
    const width = 14 + Math.round(next() * 12);
    const height = low + Math.round(next() * (high - low));
    markup += `<rect class="${tone}" x="${x}" y="${-height}" width="${width}" height="${height + 60}"/>`;
    if (windows) {
      for (let y = -height + 6; y < -4; y += 8) {
        for (let column = x + 4; column < x + width - 4; column += 6) {
          if (next() > 0.5) markup += `<rect class="lit" x="${column}" y="${y}" width="2.5" height="3.5"/>`;
        }
      }
    }
    x += width + (next() > 0.7 ? 3 : 0);
  }
  return markup;
}

const at = (x: number, y: number, content: string, scale = 1) =>
  `<g transform="translate(${x} ${y}) scale(${scale})">${content}</g>`;
const lit = (x: number, y: number, width = 5, height = 8, radius = 0) =>
  `<rect class="lit" x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}"/>`;

const araucaria = (x: number, h: number) =>
  at(
    x,
    0,
    `<path class="near" d="M-2 50L-1.5 ${-h}h3L2 50z"/>${[
      [0, 24],
      [9, 20],
      [18, 13]
    ]
      .map(([d, w]) => {
        const y = -h + d!;
        return `<path class="near" d="M${-w!} ${y - 7}Q0 ${y + 9} ${w} ${y - 7}Q${w! * 0.8} ${y + 7} 0 ${y + 7}T${-w!} ${y - 7}z"/>`;
      })
      .join("")}<path class="near" d="M-15 ${-h - 2}Q0 ${-h - 13} 15 ${-h - 2}Q0 ${-h + 6} -15 ${-h - 2}z"/>`
  );

const palm = (x: number, h: number, lean: number) =>
  at(
    x,
    0,
    `<path class="near-line" stroke-width="3" d="M0 50Q${-lean} ${-h * 0.4} ${lean} ${-h}"/>${[
      [-26, 2],
      [-22, -12],
      [-8, -18],
      [12, -17],
      [24, -9],
      [26, 5]
    ]
      .map(([dx, dy]) => `<path class="near-line" stroke-width="3.5" d="M${lean} ${-h}q${dx! * 0.5} ${dy! - 8} ${dx} ${dy! + 8}"/>`)
      .join("")}`
  );

const pine = (x: number, h: number, tone: Tone = "near") =>
  at(x, 0, `<path class="${tone}" d="M0 ${-h}L${h * 0.2} ${-h * 0.62}h${-h * 0.07}L${h * 0.28} ${-h * 0.3}h${-h * 0.09}L${h * 0.36} 0H${h * 0.05}V50H${-h * 0.05}V0H${-h * 0.36}L${-h * 0.19} ${-h * 0.3}h${-h * 0.09}L${-h * 0.13} ${-h * 0.62}h${-h * 0.07}z"/>`);

const tree = (x: number, h: number) =>
  at(x, 0, `<path class="near" d="M-2 50V${-h * 0.5}h4V50z"/><circle class="near" cy="${-h * 0.65}" r="${h * 0.36}"/><circle class="near" cx="${h * 0.24}" cy="${-h * 0.48}" r="${h * 0.25}"/><circle class="near" cx="${-h * 0.25}" cy="${-h * 0.46}" r="${h * 0.24}"/>`);

const house = (x: number, w: number, h: number, tone: Tone = "near") =>
  at(x, 0, `<path class="${tone}" d="M-3 ${-h}L${w / 2} ${-h - w * 0.42}L${w + 3} ${-h}H${w}V50H0V${-h}z"/>${lit(w * 0.2, -h + 5, 5, 6)}${lit(w * 0.62, -h + 5, 5, 6)}`);

const boat = (x: number, y: number) =>
  at(x, y, `<g class="bob"><path d="M0-26V0h16zM-3-20V0h-10z" fill="#fff" opacity=".9"/><path d="M-16 2h36l-6 6h-25z" fill="#fff"/></g>`);

const jangada = (x: number, y: number) =>
  at(x, y, `<g class="bob"><path d="M-4 1Q-2-20 6-34Q22-14 18-3z" fill="#fff" opacity=".92"/><path d="M-16 2h38l-3 4h-32z" fill="#ffd257"/></g>`);

const turbine = (x: number, h: number, seconds: number) =>
  at(
    x,
    0,
    `<path d="M-1.6 50L-.8 ${-h}h1.6L1.6 50z" fill="#fff" opacity=".85"/><g transform="translate(0 ${-h})"><g class="spin" style="animation-duration:${seconds}s">${[0, 120, 240]
      .map((angle) => `<path transform="rotate(${angle})" d="M-1.3 0L0-26 1.7 0z" fill="#fff"/>`)
      .join("")}</g><circle r="2.2" fill="#fff"/></g>`
  );

const sea = (y: number) =>
  `<rect class="sea" x="-2000" y="${y}" width="4000" height="120"/>${[
    [30, 9],
    [120, 17],
    [210, 8],
    [330, 15],
    [270, 24]
  ]
    .map(([x, dy], index) => `<path class="glint" style="animation-delay:${-index * 1.3}s" d="M${x} ${y + dy!}h34"/>`)
    .join("")}`;

const colonial = (from: number, count: number, seed: number, bottom = 20) => {
  const next = random(seed);
  let markup = "";
  let x = from;
  for (let index = 0; index < count; index += 1) {
    const w = 24 + Math.round(next() * 6);
    const h = 30 + Math.round(next() * 14);
    markup += `<path class="${index % 2 ? "near" : "far"}" d="M${x} ${bottom}V${-h}h4v-6h5v-5q${w / 2 - 9}-12 ${w - 18} 0v5h5v6h4V${bottom}z"/>`;
    for (const row of [0, 1]) for (const column of [0, 1]) markup += lit(x + 5 + column * (w - 15), -h + 5 + row * 14, 5, 8, 2.5);
    x += w + 1;
  }
  return markup;
};

const DRAWINGS: Record<LandscapeId, () => string> = {
  "sao-paulo": () =>
    blocks("far", 11, -6, 400, 46, 92) +
    '<path class="far" d="M76 50V-88h7v-18h7v-14h7v-20h2v20h7v14h7v18h7V50z"/>' +
    blocks("near", 29, -4, 200, 22, 60, true) +
    blocks("near", 7, 352, 410, 24, 52, true) +
    `<g class="near-line" stroke-width="1">${[0, 1, 2, 3, 4, 5, 6]
      .map((i) => `<path d="M271 ${-112 + i * 6}L${206 + i * 8}-14M299 ${-112 + i * 6}L${364 - i * 8}-14"/>`)
      .join("")}</g><path class="near-line" stroke-width="7" d="M266 40L300-116M304 40L270-116"/><path class="near" d="M190-16h190v6H190z"/>`,

  rio: () =>
    '<path class="far" d="M-40 50C10 10 40-50 72-104q10-14 20 0C122-56 150-20 190-10S380-30 440 50z"/><path class="far" d="M69-131.5l10-1.2h6l10 1.2v2.7l-10 1.2 1.6 19.5h-9.2l1.6-19.5-10-1.2zM82-138.5a2.7 2.7 0 1 0 .1 0z"/>' +
    sea(-6) +
    '<path class="near" d="M150 14C168-30 186-54 208-54S240-30 250-12C258-60 268-118 296-118S330-60 346 14z"/><path class="near-line" stroke-width="1.2" d="M208-54L290-117"/><rect class="cable-car" x="243" y="-87" width="11" height="7" rx="2" fill="#ffd257"/>' +
    boat(60, 18),

  brasilia: () =>
    '<path class="far" d="M-10 50V-18Q80-34 200-24T410-20V50z"/>' +
    blocks("far", 19, 4, 96, 22, 44) +
    '<path class="near" d="M186 20V-104h9V20zM203 20V-104h9V20zM194-58h10v7h-10z"/>' +
    [0, 1, 2, 3, 4, 5, 6, 7].map((i) => lit(188.5, -98 + i * 11, 4, 3) + lit(205.5, -93 + i * 11, 4, 3)).join("") +
    '<path class="near" d="M104-14h190v10H104zM112-4h174V50H112zM128-14q24-28 48 0zM226-32h56q-6 18-20 18h-16q-14 0-20-18z"/>' +
    `<g class="near-line" stroke-width="3.5">${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M${318 + i * 11} 30Q${336 + i * 4}-24 ${322 + i * 9.5}-62"/>`).join("")}</g>` +
    tree(30, 34) +
    tree(72, 26),

  salvador: () =>
    '<path class="far" d="M170 50V-40Q186-78 224-80H440V50z"/>' +
    at(218, -78, colonial(0, 7, 13, 1)) +
    sea(-2) +
    '<path class="near" d="M138 40V-112h20V40zM134-112h100v12H134zM222-104h9V-60h-9z"/>' +
    [0, 1, 2, 3, 4, 5].map((i) => lit(145, -92 + i * 14, 6, 5)).join("") +
    [0, 1, 2, 3, 4].map((i) => lit(164 + i * 12, -109, 7, 5)).join("") +
    '<path class="near" d="M262 50Q300-24 360-22T440-30V50z"/>' +
    palm(300, 58, 8) +
    boat(60, 14) +
    boat(98, 24),

  fortaleza: () =>
    blocks("far", 31, 90, 300, 34, 88) +
    blocks("near", 43, 150, 262, 20, 48, true) +
    turbine(318, 104, 5) +
    turbine(352, 84, 4.2) +
    turbine(384, 112, 6) +
    sea(0) +
    jangada(48, 22) +
    jangada(118, 14) +
    palm(270, 70, -9) +
    palm(292, 54, 8),

  "belo-horizonte": () =>
    '<path class="far" d="M-10 50V-54L36-92l30 16 44-40 46 34 40-22 52 40 44-26 50 34 40-18 40 22V50z"/>' +
    blocks("near", 61, -4, 120, 26, 62, true) +
    blocks("near", 67, 300, 410, 28, 66, true) +
    '<path class="near" d="M136 50V-14q10-22 20 0 9-20 18 0 24-60 48 0 9-20 18 0 10-22 20 0V50zM272 50L276-66h8L288 50z"/><path d="M188-14q10-30 20 0z" fill="#fff" opacity=".35"/>' +
    [0, 1, 2, 3].map((i) => lit(144 + i * 30, 4, 5, 9, 2.5)).join(""),

  manaus: () =>
    blocks("far", 71, -6, 130, 26, 58) +
    `<g>${[250, 280, 310, 342, 374, 402].map((x, i) => `<circle class="far" cx="${x}" cy="${-22 - (i % 3) * 7}" r="${26 + (i % 2) * 7}"/>`).join("")}</g>` +
    '<path class="near" d="M136 30V-40h100V30zM128-40h116v-6H128zM158-46h56v-12h-56zM160-58q0-34 26-36 26 2 26 36zM184-94h4v-12h-4z"/><path d="M168-60q2-22 18-26 16 4 18 26z" fill="#ffd257" opacity=".55"/>' +
    [0, 1, 2, 3, 4, 5].map((i) => lit(143 + i * 15.5, -32, 6, 14, 3)).join("") +
    sea(2) +
    `${[14, 44, 74, 272, 306, 340, 376].map((x, i) => tree(x, 34 + (i % 3) * 7)).join("")}` +
    boat(196, 26),

  curitiba: () =>
    blocks("far", 17, -6, 400, 24, 62) +
    '<path class="near" d="M128 50V-22a22 22 0 0 1 40-8v-8a30 30 0 0 1 60 0v8a22 22 0 0 1 40 8V50z"/><g stroke="#fff" opacity=".38" fill="none"><path d="M198-68V20M184-64V20M212-64V20M168-38h60M168-20h60M138-34V20M150-41V20M258-34V20M246-41V20M128-14h140"/></g>' +
    araucaria(34, 88) +
    araucaria(88, 62) +
    araucaria(312, 76) +
    araucaria(366, 104),

  recife: () =>
    blocks("far", 23, 120, 400, 30, 96) +
    colonial(6, 8, 5) +
    sea(4) +
    palm(262, 74, 10) +
    palm(300, 94, -8) +
    palm(352, 68, 12) +
    boat(170, 26),

  "porto-alegre": () =>
    blocks("far", 41, -6, 230, 30, 74) +
    '<path class="far" d="M220 50C270-6 340-16 440-20V50z"/><path class="near" d="M212 20V-40h80V20zM264-40L266.5-128h7L276-40z"/>' +
    [0, 1, 2, 3, 4].map((i) => lit(220 + i * 14, -30, 7, 16)).join("") +
    sea(0) +
    boat(110, 20),

  florianopolis: () =>
    '<path class="far" d="M-20 50C30-20 60-60 110-62S200-20 240-30 320-84 370-78 430-30 440 50z"/>' +
    blocks("far", 53, 276, 400, 26, 60) +
    sea(-4) +
    `<path class="near-line" stroke-width="3" d="M-10-22Q70-22 124-98Q200 0 276-98Q330-22 410-22"/><path class="near-line" stroke-width="1.3" d="${Array.from({ length: 13 }, (_, i) => {
      const x = 134 + i * 11;
      const y = -98 + 98 * (1 - ((x - 200) / 76) ** 2) * 0.5;
      return `M${x} ${y.toFixed(1)}V-20`;
    }).join("")}"/><path class="near" d="M120 40V-102h8V40zM272 40V-102h8V40zM116-62h16v5h-16zM268-62h16v5h-16zM-10-22h420v6H-10z"/>` +
    boat(66, 22) +
    boat(214, 18),

  metropole: () =>
    blocks("far", 83, -6, 400, 46, 100) +
    '<path class="far" d="M232 50V-108h8v-16h6v-18h2v18h6v16h8V50z"/>' +
    blocks("near", 89, -4, 400, 22, 66, true),

  "metropole-praia": () =>
    blocks("far", 97, -6, 400, 40, 98) + blocks("near", 101, 40, 260, 20, 54, true) + sea(0) + palm(300, 82, -9) + palm(346, 64, 11) + boat(120, 20),

  praia: () =>
    '<path class="far" d="M-20 50C40-10 90-44 150-40S260-4 300-12 380-34 440-30V50z"/>' +
    [house(20, 28, 18, "far"), house(58, 32, 22), house(104, 26, 16, "far"), house(140, 30, 20)].join("") +
    sea(2) +
    palm(236, 72, 10) +
    palm(284, 92, -9) +
    palm(340, 66, 12) +
    boat(196, 24),

  "metropole-porto": () =>
    blocks("far", 103, -6, 400, 44, 104) +
    blocks("near", 107, 60, 330, 22, 62, true) +
    sea(0) +
    boat(40, 20) +
    boat(250, 26),

  porto: () =>
    '<path class="far" d="M-20 50L30-34 80-66 126-30 170-58 230-96 290-40 340-70 440-20V50z"/>' +
    [house(96, 28, 20), house(130, 24, 28, "far"), house(158, 30, 20), house(194, 26, 26, "far"), house(224, 30, 18)].join("") +
    [18, 40, 66, 268, 290].map((x, i) => pine(x, 40 + (i % 3) * 12)).join("") +
    sea(2) +
    '<path class="near" d="M330 40Q346-2 372-4T440 0V50zM360 0L364-66h12L380 0zM361-68h18v4h-18zM364-82h12v14h-12zM362-82L370-92 378-82z"/>' +
    lit(366, -80, 8, 10) +
    lit(368, -44, 4, 7) +
    boat(80, 22) +
    boat(196, 26),

  serra: () =>
    '<path class="far" d="M-20 50L40-70 74-34 128-126 176-52 214-84 262-30 310-104 356-48 420-88V50z"/>' +
    house(150, 34, 20) +
    house(206, 28, 16) +
    [14, 44, 78, 112, 262, 292, 326, 358, 390].map((x, i) => pine(x, 46 + ((i * 7) % 4) * 11)).join(""),

  interior: () =>
    '<path class="far" d="M-20 50C40-34 110-46 180-26S320-56 440-22V50z"/>' +
    '<path class="near" d="M178 40V-34h44V40zM174-34L200-54l26 20zM186-50V-84h28v34zM184-84L200-108l16 24zM199-122h2v14h-2zM195.5-118h9v2h-9z"/>' +
    lit(196, -76, 8, 12, 4) +
    lit(195, -20, 10, 16, 5) +
    [house(20, 34, 20), house(64, 28, 16, "far"), house(100, 36, 22), house(244, 34, 20), house(288, 28, 16, "far")].join("") +
    tree(150, 44) +
    tree(236, 36) +
    tree(334, 52) +
    at(368, 0, `<path class="near-line" stroke-width="2" d="M-8 40L-1.5-62M8 40L1.5-62M-6 0h12M-4-24h8"/><g transform="translate(0 -64)"><g class="spin" style="animation-duration:7s">${Array.from({ length: 10 }, (_, i) => `<path class="near" transform="rotate(${i * 36})" d="M-1 0L-3-15h6L1 0z"/>`).join("")}</g></g>`)
};

export const drawLandscape = (id: LandscapeId) => DRAWINGS[id]();
