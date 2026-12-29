import { kmBetween } from "./nearby";
import { Place } from "./sphere";

export interface Beach extends Place {
  name: string;
  place: string;
  celsius: number;
  waveMeters?: number;
}

type Color = readonly [red: number, green: number, blue: number];
type Stop = readonly [at: number, color: Color];

/** As cores que a NASA usa na camada, de 0 a 32 graus. */
const NASA: Stop[] = [
  [0, [69, 1, 53]],
  [0.15, [103, 11, 110]],
  [0.27, [31, 28, 93]],
  [0.39, [34, 87, 170]],
  [0.5, [48, 170, 245]],
  [0.58, [28, 175, 23]],
  [0.69, [255, 240, 0]],
  [0.74, [255, 185, 0]],
  [0.81, [250, 109, 0]],
  [0.92, [181, 29, 0]],
  [1, [130, 10, 0]]
];
/** As nossas: do azul fundo ao coral, sem os verdes e roxos fortes. */
const OURS: Stop[] = [
  [0, [13, 18, 56]],
  [0.28, [18, 61, 140]],
  [0.5, [20, 143, 179]],
  [0.63, [102, 212, 184]],
  [0.77, [253, 204, 122]],
  [0.89, [247, 120, 84]],
  [1, [204, 41, 77]]
];
export const SEA_HOTTEST = 32;
const css = ([red, green, blue]: Color) => `rgb(${red}, ${green}, ${blue})`;
export const SEA_GRADIENT = `linear-gradient(90deg, ${OURS.map(([at, color]) => `${css(color)} ${at * 100}%`).join(", ")})`;

/** Em que ponto da escala da NASA está esta cor. */
export function heatOf(color: Color): number {
  let [best, heat] = [Infinity, 0];
  for (let i = 0; i < NASA.length - 1; i++) {
    const [[from, a], [to, b]] = [NASA[i]!, NASA[i + 1]!];
    const step = a.map((value, k) => b[k]! - value);
    const along = Math.max(0, Math.min(1, step.reduce((sum, value, k) => sum + value * (color[k]! - a[k]!), 0) / step.reduce((sum, value) => sum + value * value, 0)));
    const away = step.reduce((sum, value, k) => sum + (color[k]! - a[k]! - value * along) ** 2, 0);
    if (away < best) [best, heat] = [away, from + (to - from) * along];
  }
  return heat;
}

function toneAt(heat: number): Color {
  const next = Math.max(1, OURS.findIndex(([at]) => at >= heat));
  const [[from, a], [to, b]] = [OURS[next - 1]!, OURS[next]!];
  const along = (heat - from) / (to - from);
  return a.map((value, k) => Math.round(value + (b[k]! - value) * along)) as unknown as Color;
}
export const seaColor = (celsius: number) => css(toneAt(Math.max(0, Math.min(1, celsius / SEA_HOTTEST))));

/** Uma imagem tem poucas cores que se repetem: cada uma só é calculada uma vez. */
const known = new Map<number, Color>();

/** Troca as cores da NASA pelas nossas, sem mexer na transparência. */
export function recolor(pixels: Uint8ClampedArray): void {
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] === 0) continue;
    const color: Color = [pixels[i]!, pixels[i + 1]!, pixels[i + 2]!];
    const key = (color[0] << 16) | (color[1] << 8) | color[2];
    let tone = known.get(key);
    if (!tone) known.set(key, (tone = toneAt(heatOf(color))));
    [pixels[i], pixels[i + 1], pixels[i + 2]] = tone;
  }
}

/** Um bloco do mapa do mar, já com as nossas cores. */
export async function seaTile(address: string, signal: AbortSignal): Promise<ImageBitmap> {
  const response = await fetch(address.replace(/^sea:/, "https:"), { signal });
  if (!response.ok) throw new Error(`A NASA respondeu ${response.status}`);
  const image = await createImageBitmap(await response.blob());
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [image.width, image.height];
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  image.close();
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  recolor(pixels.data);
  context.putImageData(pixels, 0, 0);
  return createImageBitmap(canvas);
}

export const nearestBeach = (beaches: Beach[], place: Place) =>
  beaches.map((beach) => ({ beach, km: kmBetween(place, beach) })).sort((a, b) => a.km - b.km)[0];

export const seaFeeling = (celsius: number) =>
  celsius >= 26 ? "Quentinha, boa para um banho" : celsius >= 22 ? "Agradável" : celsius >= 18 ? "Fresca" : "Fria, é para os corajosos";
