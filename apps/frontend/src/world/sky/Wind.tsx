import { hourText } from "../../lib/math";
import { Place } from "../../lib/sphere";
import { City, Forecast } from "../../lib/types";
import { WIND_COLORS, windAt, windColor, WindField, windOrigin } from "../../lib/wind";
import { PanelHead, PlaceCard, Scale } from "./parts";

const COLORS = `linear-gradient(90deg, ${WIND_COLORS.map(([, color]) => color).join(", ")})`;
const SPOTS: Array<Place & { name: string; place: string }> = [
  { name: "Patagônia", place: "Argentina", latitude: -50, longitude: -70 },
  { name: "Passagem de Drake", place: "Antártida", latitude: -59, longitude: -64 },
  { name: "Reykjavik", place: "Islândia", latitude: 64, longitude: -22 },
  { name: "Wellington", place: "Nova Zelândia", latitude: -41.3, longitude: 174.8 },
  { name: "Atlântico Norte", place: "Alto-mar", latitude: 52, longitude: -32 },
  { name: "Tóquio", place: "Japão", latitude: 35.6, longitude: 139.8 },
  { name: "Cidade do Cabo", place: "África do Sul", latitude: -34, longitude: 18.4 },
  { name: "Chicago", place: "Estados Unidos", latitude: 41.9, longitude: -87.6 },
  { name: "Fortaleza", place: "Ceará", latitude: -3.6, longitude: -38.4 }
];

const speedAt = (field: WindField, place: Place) => Math.hypot(...windAt(field, place));

function Compass({ from }: { from: number }) {
  return (
    <svg className="compass" viewBox="0 0 100 100" role="img" aria-label={`O vento vem do ${windOrigin(from)}`}>
      <circle cx="50" cy="50" r="47" fill="#ffffff12" stroke="#ffffff30" />
      {Array.from({ length: 24 }, (_, i) => (
        <path key={i} d={`M50 6v${i % 6 ? 4 : 8}`} stroke="#fff" strokeOpacity={i % 6 ? 0.35 : 0.9} strokeWidth="1.6" transform={`rotate(${i * 15} 50 50)`} />
      ))}
      <text x="50" y="27" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="700">
        N
      </text>
      {/* A seta aponta para onde o vento vai. */}
      <g className="needle" style={{ transform: `rotate(${from + 180}deg)` }}>
        <path d="M50 21l10 33-10-7-10 7z" fill="#ffd257" />
      </g>
    </svg>
  );
}

interface Props {
  city: City;
  forecast?: Forecast;
  wind?: WindField;
  failed: boolean;
  onVisit: (place: Place) => void;
}

export function WindPanel({ city, forecast, wind, failed, onVisit }: Props) {
  const now = forecast?.now;
  const spots = wind ? SPOTS.map((spot) => ({ ...spot, speed: speedAt(wind, spot) })).sort((a, b) => b.speed - a.speed) : [];
  const details = now && [now.windFrom !== undefined && `Vem do ${windOrigin(now.windFrom)}`, now.gustKmh !== undefined && `rajadas de ${Math.round(now.gustKmh)}\u00a0km/h`].filter(Boolean);
  return (
    <>
      <PanelHead kicker={`Vento em ${city.name}`} title={now ? String(Math.round(now.windKmh)) : "–"} unit="km/h" side={now?.windFrom !== undefined && <Compass from={now.windFrom} />}>
        {details?.join(", com ")}
      </PanelHead>
      <Scale colors={COLORS} labels={["Calmo", "80 km/h ou mais"]} />
      {wind ? (
        <>
          <h2 className="shelf-title">Vento pelo mundo</h2>
          <div className="shelf">
            {spots.map((spot) => (
              <PlaceCard key={spot.name} value={String(Math.round(spot.speed))} unit="km/h" color={windColor(spot.speed)} name={spot.name} place={spot.place} onClick={() => onVisit(spot)} />
            ))}
          </div>
        </>
      ) : (
        <p className="empty" role="status">
          {failed ? "O vento do mundo não respondeu agora." : "Buscando o vento do mundo…"}
        </p>
      )}
      <p className="note">
        {wind && `Previsão para as ${hourText(wind.time)}, não medição. `}Dados: <a href="https://www.nco.ncep.noaa.gov/pmb/products/gfs/">NOAA</a> e{" "}
        <a href="https://open-meteo.com/">Open-Meteo</a>.
      </p>
    </>
  );
}
