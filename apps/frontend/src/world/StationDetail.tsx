import { useEffect, useState } from "react";
import { stationAt } from "../lib/station";
import { StationPoint } from "../lib/types";
import { BackButton } from "./BackButton";
import { STATION } from "./WorldMap";

export function StationDetail({ points, onBack }: { points: StationPoint[]; onBack: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const station = stationAt(points, now);

  return (
    <div className="event-detail">
      <BackButton onBack={onBack} />
      <div className="event-title">
        <span className="badge" style={{ background: STATION.color }} aria-hidden="true">
          <svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: STATION.symbol }} />
        </span>
        <div>
          <h2>Estação Espacial Internacional</h2>
          <p>{station ? "Posição ao vivo" : "Sem a posição agora"}</p>
        </div>
      </div>
      {station && (
        <dl className="facts">
          <div>
            <dt>Altitude</dt>
            <dd>{Math.round(station.altitudeKm)} km</dd>
          </div>
          <div>
            <dt>Velocidade</dt>
            <dd>{(Math.round(station.speedKmh / 100) * 100).toLocaleString("pt-BR")} km/h</dd>
          </div>
        </dl>
      )}
      <p>Ela dá uma volta na Terra a cada 93 minutos. A linha tracejada mostra a próxima volta.</p>
      <a href="https://www.nasa.gov/international-space-station/" target="_blank" rel="noopener noreferrer">
        Ver no site da NASA
      </a>
    </div>
  );
}
