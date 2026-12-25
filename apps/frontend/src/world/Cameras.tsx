import { ReactNode } from "react";
import { Camera, looksDark, sunNow } from "../lib/cameras";
import { ago } from "../lib/worldEvents";
import { BackButton } from "./BackButton";
import { CameraPlayer } from "./CameraPlayer";
import { CAMERA } from "./WorldMap";

export function CameraBadge() {
  return (
    <span className="badge" style={{ background: CAMERA.color }} aria-hidden="true">
      <svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: CAMERA.symbol }} />
    </span>
  );
}

export function CameraList({ cameras, now, onPick }: { cameras: Camera[]; now: number; onPick: (id: string) => void }) {
  if (cameras.length === 0) return <p className="empty">Nenhuma câmera agora. Tente de novo daqui a pouco.</p>;
  return (
    <ul className="events">
      {cameras.map((camera) => (
        <li key={camera.id}>
          <button type="button" onClick={() => onPick(camera.id)}>
            <CameraBadge />
            <span>
              <b>{camera.title}</b>
              <small>{camera.place}</small>
              <small>
                {camera.live ? "Ao vivo" : "Fotos ao longo do dia"}
                {sunNow(camera, now) ? `. ${SUN[sunNow(camera, now)!]}` : looksDark(camera, now) && (camera.kind === "aurora" ? ", e é noite lá" : ", mas é noite lá")}
              </small>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

const SUN = { rising: "O sol está nascendo lá", setting: "O sol está se pondo lá" };

interface DetailProps {
  camera: Camera;
  now: number;
  backLabel?: string;
  onBack: () => void;
  children?: ReactNode;
}

export function CameraDetail({ camera, now, backLabel = "Todas as câmeras", onBack, children }: DetailProps) {
  return (
    <div className="event-detail camera-detail">
      <BackButton onBack={onBack} label={backLabel} />
      <CameraPlayer key={camera.id} camera={camera} />
      <h2>{camera.title}</h2>
      <p>{camera.place}</p>
      {sunNow(camera, now) && <p>{SUN[sunNow(camera, now)!]} agora.</p>}
      {children}
      {!camera.live && (
        <p>Esta câmera manda fotos em sequência, e não vídeo.{camera.updatedAt && ` Última foto ${ago(camera.updatedAt, now)}.`}</p>
      )}
      {looksDark(camera, now) && camera.kind !== "aurora" && <p>É noite lá agora: a imagem pode estar escura.</p>}
      <a href={camera.url} target="_blank" rel="noopener noreferrer">
        Ver na fonte ({camera.credit})
      </a>
      {camera.id.startsWith("windy-") && <WindyCredit />}
    </div>
  );
}

/** Texto exigido pela Windy para usar o catálogo dela. */
export function WindyCredit() {
  return (
    <p className="note">
      Webcams provided by <a href="https://windy.com">Windy.com</a> — <a href="https://www.windy.com/webcams/add">add a webcam</a>
    </p>
  );
}
