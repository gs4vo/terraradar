import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { fetchEarth } from "../../lib/api";
import { EarthPhoto } from "../../lib/space";
import { SpaceProps } from "./live";

/** O meio do Brasil. */
const HOME = -52;
const apart = (longitude: number) => Math.abs(((longitude - HOME + 540) % 360) - 180);
const nearHome = (photos: EarthPhoto[]) => photos.reduce((best, photo, i) => (apart(photo.longitude) < apart(photos[best]!.longitude) ? i : best), 0);

export function EarthPhotos({ onPoints, onTurn }: SpaceProps) {
  const { data, isError } = useQuery({ queryKey: ["earth"], queryFn: ({ signal }) => fetchEarth(signal), staleTime: 60 * 60_000 });
  const [chosen, setChosen] = useState<number>();
  useEffect(() => onPoints([]), [onPoints]);
  const index = data && Math.min(chosen ?? nearHome(data), data.length - 1);
  const photo = index === undefined ? undefined : data![index];
  // O globo mostra o mesmo lado que a foto.
  useEffect(() => {
    if (photo) onTurn(photo, 1);
  }, [photo, onTurn]);

  if (!data || !photo) {
    return (
      <p className="empty" role="status">
        {isError ? "As fotos da NASA não responderam agora. Tente de novo daqui a pouco." : "Buscando a foto…"}
      </p>
    );
  }
  const time = new Date(photo.time);
  return (
    <div className="whole-earth">
      <figure>
        {/* A pequena aparece na hora, atrás da grande. */}
        <img key={photo.image} src={photo.image} alt="A Terra inteira, iluminada pelo Sol, vista do espaço" width={1080} height={1080} style={{ backgroundImage: `url(${photo.small})` }} />
        <figcaption>
          {time.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}, às {time.getHours()}h{String(time.getMinutes()).padStart(2, "0")}
        </figcaption>
      </figure>
      {data.length > 1 && (
        <input type="range" min={0} max={data.length - 1} step={1} value={index} aria-label="Girar a Terra ao longo do dia" onChange={(event) => setChosen(Number(event.target.value))} />
      )}
      <p>É uma foto só, de verdade, tirada a 1,5 milhão de km daqui, quatro vezes mais longe que a Lua. Arraste para ver a Terra girar naquele dia.</p>
      <p className="note">Câmera EPIC, da NASA, na nave DSCOVR. As fotos chegam com um ou dois dias de atraso, às vezes mais.</p>
    </div>
  );
}
