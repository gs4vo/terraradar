import { Film } from "./film";

/** Radares de chuva reunidos pelo RainViewer: gratuito para sites pequenos, com crédito e no máximo 100 imagens por minuto. */

interface RainViewerMaps {
  host?: string;
  radar?: { past?: Array<{ time: number; path: string }> };
}

/** De 30 em 30 minutos: dá para ver o movimento sem passar do limite de imagens. */
const STEP = 3;
const MAX_FRAMES = 5;

export function toRadar({ host, radar }: RainViewerMaps, wide = false): Film {
  const past = radar?.past ?? [];
  if (!host?.startsWith("https://") || past.length === 0) throw new Error("Radar em um formato desconhecido");
  const last = past.length - 1;
  return {
    frames: past
      .filter((_, index) => (last - index) % STEP === 0)
      .slice(-MAX_FRAMES)
      .map(({ time, path }) => ({ time: time * 1000, tiles: `${host}${path}/512/{z}/{x}/{y}/2/1_1.png` })),
    // Em telas grandes, imagens esticadas: em tamanho normal, o filme passaria do limite de 100 por minuto.
    tileSize: wide ? 1024 : 512,
    maxZoom: 7,
    opacity: 0.85,
    below: "plates",
    // Escurece onde não há radar.
    backdrop: { tiles: `${host}/v2/coverage/0/512/{z}/{x}/{y}/0/0_0.png`, tileSize: 1024, maxZoom: 5, opacity: 0.16, below: "alert-fill" }
  };
}

export async function fetchRadar(signal?: AbortSignal): Promise<Film> {
  const response = await fetch("https://api.rainviewer.com/public/weather-maps.json", { signal });
  if (!response.ok) throw new Error(`O radar respondeu ${response.status}`);
  return toRadar((await response.json()) as RainViewerMaps, innerWidth >= 820);
}
