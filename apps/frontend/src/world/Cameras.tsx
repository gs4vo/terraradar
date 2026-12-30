import { ReactNode, useState } from "react";
import { bestFirst, Camera, featured, likesNight, looksDark, sunNow } from "../lib/cameras";
import { toneOf } from "../lib/tones";
import { ago } from "../lib/worldEvents";
import { BackButton } from "./BackButton";
import { CameraPlayer } from "./CameraPlayer";
import { Photo } from "./Photo";
import { Reel } from "./Reel";

interface PanelProps {
  cameras: Camera[];
  now: number;
  /** Uma câmera ficou no meio da faixa: o globo vira para ela. */
  onShow: (camera: Camera) => void;
  onPick: (id: string) => void;
  onSurprise: () => void;
}

const PAGE = 20;

/** As imagens mandam: uma faixa com as mais bonitas e, abaixo, todas as outras. */
export function CameraPanel({ cameras, now, onShow, onPick, onSurprise }: PanelProps) {
  // A lista muda conforme o mapa anda; a faixa não pode trocar debaixo do dedo.
  const [reel, setReel] = useState(() => featured(cameras, now));
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(PAGE);
  if (reel.length < 4) {
    const more = featured(cameras, now);
    if (more.length > reel.length) setReel(more);
  }
  if (cameras.length === 0) return <p className="empty">Nenhuma câmera agora. Tente de novo daqui a pouco.</p>;
  const rest = bestFirst(cameras.filter((camera) => !reel.includes(camera)), now);
  return (
    <>
      {reel.length > 0 && (
        <Reel
          className="camera-reel"
          label="Câmeras em destaque"
          index={index}
          onSettle={(at) => {
            setIndex(at);
            onShow(reel[at]!);
          }}
        >
          {reel.map((camera, i) => (
            <button key={camera.id} type="button" className="shot" onClick={() => (i === index ? onPick(camera.id) : setIndex(i))}>
              <Photo src={camera.photo} sharp />
              <em>
                <i data-live={camera.live || undefined}>{camera.live ? "Ao vivo" : "Fotos do dia"}</i>
                <i>{sunNow(camera, now) ? SUN_SHORT[sunNow(camera, now)!] : looksDark(camera, now) ? "É noite lá" : "É dia lá"}</i>
              </em>
              <span>
                {camera.title}
                <small>{camera.place}</small>
              </span>
            </button>
          ))}
        </Reel>
      )}
      <button type="button" className="wide-button" onClick={onSurprise}>
        Me surpreenda
      </button>
      {rest.length > 0 && (
        <>
          <h2 className="shelf-title">Mais lugares</h2>
          <div className="picture-grid">
            {rest.slice(0, shown).map((camera) => (
              <button key={camera.id} type="button" className="mini" style={toneOf(camera.title)} onClick={() => onPick(camera.id)}>
                <Photo src={camera.photo} />
                <span>
                  {camera.title}
                  <small>{camera.place}</small>
                </span>
              </button>
            ))}
          </div>
          {rest.length > shown && (
            <button type="button" className="wide-button" onClick={() => setShown(shown + PAGE)}>
              Ver mais câmeras
            </button>
          )}
        </>
      )}
    </>
  );
}

const SUN_SHORT = { rising: "Sol nascendo", setting: "Sol se pondo" };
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
      {looksDark(camera, now) && !likesNight(camera) && <p>É noite lá agora: a imagem pode estar escura.</p>}
      {camera.night && !looksDark(camera, now) && <p>É dia lá agora. Volte quando for noite no Havaí, da madrugada ao começo da tarde no Brasil, para ver as estrelas.</p>}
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
