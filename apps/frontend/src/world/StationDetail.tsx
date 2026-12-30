import { useEffect, useState } from "react";
import { Camera, STATION_CAMERAS } from "../lib/cameras";
import { CraftId } from "../lib/space";
import { stationAt } from "../lib/station";
import { StationPoint } from "../lib/types";
import { BackButton } from "./BackButton";
import { CameraPlayer } from "./CameraPlayer";
import { CrewOf } from "./live/Crew";
import { CRAFTS, STATION } from "./WorldMap";

const SHORT: Record<string, string> = { iss: "NASA", "iss-nasa": "NASA, outra janela", "iss-sen": "Sen, em 4K" };

const TEXTS = {
  station: {
    name: "Estação Espacial Internacional",
    about: "Ela dá uma volta na Terra a cada 93 minutos. A linha tracejada mostra a próxima volta.",
    url: "https://www.nasa.gov/international-space-station/",
    source: "Ver no site da NASA"
  },
  tiangong: {
    name: "Tiangong, a estação da China",
    about: "O nome quer dizer “palácio celestial”. Ela dá uma volta na Terra a cada 92 minutos e não tem câmera pública ao vivo.",
    url: "https://pt.wikipedia.org/wiki/Esta%C3%A7%C3%A3o_espacial_Tiangong",
    source: "Ler na Wikipédia"
  },
  hubble: {
    name: "Telescópio Hubble",
    about: "Do tamanho de um ônibus, ele fotografa o universo desde 1990, acima do ar que embaça a visão de quem está no chão.",
    url: "https://science.nasa.gov/mission/hubble/",
    source: "Ver no site da NASA"
  }
};

interface Props {
  points: StationPoint[];
  /** Sem ele, é a Estação Espacial Internacional. */
  craft?: CraftId;
  /** A câmera que abre primeiro. */
  camera?: Camera;
  backLabel?: string;
  onBack: () => void;
}

export function StationDetail({ points, craft, camera: first = STATION_CAMERAS[0], backLabel, onBack }: Props) {
  const [now, setNow] = useState(() => Date.now());
  const [camera, setCamera] = useState(first);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const at = stationAt(points, now);
  const text = TEXTS[craft ?? "station"];
  const { color, symbol } = craft ? CRAFTS[craft] : STATION;

  return (
    <div className="event-detail">
      <BackButton onBack={onBack} label={backLabel} />
      {!craft && camera && (
        <>
          <CameraPlayer key={camera.id} camera={camera} />
          <div className="kinds" role="group" aria-label="Câmera da estação">
            {STATION_CAMERAS.map((option) => (
              <button key={option.id} type="button" aria-pressed={option.id === camera.id} onClick={() => setCamera(option)}>
                {SHORT[option.id] ?? option.credit}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="event-title">
        <span className="badge" style={{ background: color }} aria-hidden="true">
          <svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: symbol }} />
        </span>
        <div>
          <h2>{text.name}</h2>
          <p>{at ? "Posição ao vivo" : "Sem a posição agora"}</p>
        </div>
      </div>
      {at && (
        <dl className="facts">
          <div>
            <dt>Altitude</dt>
            <dd>{Math.round(at.altitudeKm)} km</dd>
          </div>
          <div>
            <dt>Velocidade</dt>
            <dd>{(Math.round(at.speedKmh / 100) * 100).toLocaleString("pt-BR")} km/h</dd>
          </div>
        </dl>
      )}
      {!craft && <p>O vídeo é a Terra vista de lá agora. Fica preto ou azul quando a estação passa pela noite ou perde o sinal.</p>}
      <p>{text.about}</p>
      {craft !== "hubble" && <CrewOf station={craft ?? "iss"} now={now} />}
      <a href={text.url} target="_blank" rel="noopener noreferrer">
        {text.source}
      </a>
    </div>
  );
}
