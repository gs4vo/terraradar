/** A câmera EPIC, a 1,5 milhão de km, sempre com o Sol atrás dela. */
export const EARTH_URL = "https://epic.gsfc.nasa.gov/api/natural";
const PICTURES = "https://epic.gsfc.nasa.gov/archive/natural";

export interface EarthPhoto {
  time: string;
  /** Lugar que está no meio da foto. */
  latitude: number;
  longitude: number;
  image: string;
  small: string;
}

export function toEarthPhotos(answer: unknown): EarthPhoto[] {
  const list = Array.isArray(answer) ? (answer as Array<{ image?: string; date?: string; centroid_coordinates?: { lat?: number; lon?: number } }>) : [];
  const photos = list.flatMap(({ image, date, centroid_coordinates: at }): EarthPhoto[] => {
    const time = Date.parse(`${date?.replace(" ", "T")}Z`);
    if (!image || !/^\w+$/.test(image) || !Number.isFinite(time) || at?.lat === undefined || at.lon === undefined) return [];
    const folder = `${PICTURES}/${date!.slice(0, 10).replaceAll("-", "/")}`;
    return [{ time: new Date(time).toISOString(), latitude: Number(at.lat.toFixed(2)), longitude: Number(at.lon.toFixed(2)), image: `${folder}/jpg/${image}.jpg`, small: `${folder}/thumbs/${image}.jpg` }];
  });
  if (photos.length === 0) throw new Error("Nenhuma foto da Terra inteira agora");
  return photos;
}
