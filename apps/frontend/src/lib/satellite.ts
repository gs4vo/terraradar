import { fetchSatelliteFrames } from "./api";
import { Film } from "./film";

const DAY = 86_400_000;
/** As fronteiras, os nomes e o ar em volta do globo ficam por cima da foto. */
const BELOW = "air";

/**
 * O GOES-19 fotografa as Américas a cada 10 minutos. O resto do mundo aparece como estava ontem de dia,
 * na foto do NOAA-21, que passa por cada lugar uma vez por dia.
 */
export async function fetchSatellite(signal?: AbortSignal): Promise<Film> {
  const frames = await fetchSatelliteFrames(signal);
  const last = frames.at(-1);
  if (!last) throw new Error("Sem fotos de satélite agora");
  const yesterday = new Date(last.time - DAY).toISOString().slice(0, 10);
  return {
    frames,
    tileSize: 512,
    maxZoom: 7,
    opacity: 1,
    solid: true,
    below: BELOW,
    backdrop: {
      tiles: `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA21_CorrectedReflectance_TrueColor/default/${yesterday}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`,
      tileSize: 512,
      maxZoom: 6,
      opacity: 1,
      below: BELOW
    }
  };
}

/** Temperatura da superfície do mar, medida por vários satélites juntos. A terra firme fica transparente. O endereço passa por `lib/sea.ts`, que troca as cores. */
export const SEA_FILM: Film = {
  frames: [
    {
      time: 0,
      tiles: "sea://gibs.earthdata.nasa.gov/wmts/epsg3857/best/GHRSST_L4_MUR_Sea_Surface_Temperature/default/default/GoogleMapsCompatible_Level7/{z}/{y}/{x}.png"
    }
  ],
  tileSize: 512,
  maxZoom: 7,
  opacity: 1,
  below: BELOW
};
