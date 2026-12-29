import { ComponentProps } from "react";
import { Place } from "../../lib/sphere";
import { onPlane } from "../projector";
import { FilmControl, PanelHead } from "./parts";

const SPOTS: Array<Place & { name: string }> = [
  { name: "Sudeste do Brasil", latitude: -21, longitude: -46 },
  { name: "Amazônia", latitude: -4, longitude: -62 },
  { name: "Caribe", latitude: 17, longitude: -72 },
  { name: "Andes", latitude: -28, longitude: -69 },
  { name: "Leste dos EUA", latitude: 37, longitude: -78 },
  { name: "Atlântico", latitude: 8, longitude: -36 }
];
const ZOOM = 4;

/** O bloco da foto em que este lugar está. */
const tileOf = (tiles: string, place: Place) => {
  const [x, y] = onPlane(place).map((value) => Math.floor(value * 2 ** ZOOM));
  return tiles.replace("{z}", String(ZOOM)).replace("{x}", String(x)).replace("{y}", String(y));
};

export function CloudsPanel({ film, failed, onVisit, ...props }: { failed: boolean; onVisit: (place: Place) => void } & Omit<ComponentProps<typeof FilmControl>, "label" | "failed">) {
  const last = film?.frames.at(-1);
  const hours = film && last ? Math.round((last.time - film.frames[0]!.time) / 3_600_000) : 0;
  return (
    <>
      <PanelHead kicker="Visto do espaço" title={hours > 1 ? `As nuvens das últimas ${hours} horas` : "As nuvens agora"}>
        Satélite a 36 mil km de altura
      </PanelHead>
      <FilmControl {...props} film={film} failed={failed && "O satélite não respondeu agora"} label="satélite GOES-19" />
      {last && (
        <>
          <h2 className="shelf-title">Veja de perto</h2>
          <div className="shelf">
            {SPOTS.map((spot) => (
              <button key={spot.name} type="button" className="cloud-card" onClick={() => onVisit(spot)}>
                <img src={tileOf(last.tiles, spot)} alt="" loading="lazy" decoding="async" />
                <span>{spot.name}</span>
              </button>
            ))}
          </div>
        </>
      )}
      <p className="note">
        À noite, o satélite vê as nuvens pelo calor. Fora das Américas, a foto é de ontem. Dados: <a href="https://www.earthdata.nasa.gov/gibs">NASA e NOAA</a>.
      </p>
    </>
  );
}
