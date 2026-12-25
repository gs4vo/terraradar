import { WIND_COLORS, WindField } from "../lib/wind";

const WIND = `linear-gradient(90deg, ${WIND_COLORS.map(([, color]) => color).join(", ")})`;
/** As cores que a NASA usa na camada, de 0 a 32 graus. */
const SEA = "linear-gradient(90deg, #450135, #670b6e 15%, #1f1c5d 27%, #2257aa 39%, #30aaf5 50%, #1caf17 58%, #fff000 69%, #ffb900 74%, #fa6d00 81%, #b51d00 92%, #820a00)";

/** Diz o que são as cores do vento ou do mar, em uma faixa pequena. */
export function LegendBar({ kind, wind, failed }: { kind: "wind" | "sea"; wind?: WindField; failed?: boolean }) {
  if (kind === "wind" && !wind) {
    return (
      <div className="film-bar legend-bar">
        <p role="status">
          <b>{failed ? "O vento não respondeu agora" : "Buscando o vento…"}</b>
        </p>
      </div>
    );
  }
  const sea = kind === "sea";
  const hour = wind && new Date(wind.time).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return (
    <div className="film-bar legend-bar">
      <p>
        <b>{sea ? "Temperatura do mar" : `Vento às ${hour}`}</b>
        <span className="legend-scale">
          {sea ? "0°" : "calmo"}
          <i style={{ background: sea ? SEA : WIND }} />
          {sea ? "32°" : "80 km/h ou mais"}
        </span>
        <small>
          {sea ? (
            <>
              Média de um dia. <a href="https://www.earthdata.nasa.gov/gibs">NASA</a>
            </>
          ) : (
            <>
              Previsão, não medição. <a href="https://www.nco.ncep.noaa.gov/pmb/products/gfs/">NOAA</a>
            </>
          )}
        </small>
      </p>
    </div>
  );
}
