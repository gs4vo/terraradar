import { Beach, nearestBeach, SEA_GRADIENT, SEA_HOTTEST, seaColor, seaFeeling } from "../../lib/sea";
import { Place } from "../../lib/sphere";
import { City } from "../../lib/types";
import { PanelHead, PlaceCard, Scale } from "./parts";

const decimal = (value: number) => value.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function SeaPanel({ city, beaches, failed, onVisit }: { city: City; beaches?: Beach[]; failed: boolean; onVisit: (place: Place) => void }) {
  const home = beaches && nearestBeach(beaches, city)?.beach;
  return (
    <>
      <PanelHead kicker={home ? `Água em ${home.name}, a praia mais perto de ${city.name}` : "Temperatura do mar"} title={home ? `${decimal(home.celsius)}°` : "Mar"} unit="">
        {home ? `${seaFeeling(home.celsius)}${home.waveMeters === undefined ? "" : `. Ondas de ${decimal(home.waveMeters)}\u00a0m`}` : failed ? "As praias não responderam agora" : "Buscando as praias…"}
      </PanelHead>
      <Scale colors={SEA_GRADIENT} labels={["0°", "16°", `${SEA_HOTTEST}°`]} />
      {beaches && (
        <>
          <h2 className="shelf-title">Como está a água</h2>
          <div className="shelf">
            {beaches.map((beach) => (
              <PlaceCard
                key={beach.name}
                sea
                value={String(Math.round(beach.celsius))}
                unit="°"
                color={seaColor(beach.celsius)}
                name={beach.name}
                place={beach.place}
                extra={beach.waveMeters === undefined ? undefined : `Ondas de ${decimal(beach.waveMeters)}\u00a0m`}
                onClick={() => onVisit(beach)}
              />
            ))}
          </div>
        </>
      )}
      <p className="note">
        O mapa é a média de um dia, da <a href="https://www.earthdata.nasa.gov/gibs">NASA</a>. As praias vêm do modelo do mar do{" "}
        <a href="https://open-meteo.com/">Open-Meteo</a>. Não use para navegar.
      </p>
    </>
  );
}
