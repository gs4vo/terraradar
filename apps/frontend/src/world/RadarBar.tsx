import { useEffect, useState } from "react";
import { Radar } from "../lib/radar";

const FRAME_MS = 800;
/** A última imagem, a de agora, fica mais tempo na tela. */
const LAST_FRAME_MS = 2000;

interface Props {
  radar?: Radar;
  failed: boolean;
  now: number;
  onFrame: (index: number) => void;
  onPreload: () => Promise<void>;
}

/** Controle do radar: a imagem mais recente, ou o filme das últimas 2 horas. */
export function RadarBar({ radar, failed, now, onFrame, onPreload }: Props) {
  const last = (radar?.frames.length ?? 1) - 1;
  const [state, setState] = useState<"still" | "loading" | "playing">("still");
  const [index, setIndex] = useState(last);
  const shown = state === "playing" ? Math.min(index, last) : last;

  useEffect(() => onFrame(shown), [onFrame, shown, radar]);
  useEffect(() => {
    if (state !== "playing") return;
    const timer = setTimeout(() => setIndex(shown === last ? 0 : shown + 1), shown === last ? LAST_FRAME_MS : FRAME_MS);
    return () => clearTimeout(timer);
  }, [state, shown, last]);

  const toggle = async () => {
    if (state !== "still") return setState("still");
    setState("loading");
    await onPreload();
    setIndex(0);
    setState((current) => (current === "loading" ? "playing" : current));
  };

  const frame = radar?.frames[shown];
  const minutes = frame ? Math.round((now - frame.time) / 60_000) : 0;
  return (
    <div className="radar-bar">
      <button type="button" onClick={() => void toggle()} disabled={!radar} aria-label={state === "still" ? "Ver as últimas 2 horas" : "Parar"}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d={state === "still" ? "M4 2l10 6-10 6z" : "M4 2h3v12H4zM9 2h3v12H9z"} />
        </svg>
      </button>
      <p role={failed ? "status" : undefined}>
        <b>
          {frame
            ? `Chuva às ${new Date(frame.time).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`
            : failed
              ? "O radar não respondeu"
              : "Buscando o radar…"}
        </b>
        {frame && <span>{state === "loading" ? "carregando o filme…" : minutes < 60 ? `há ${Math.max(1, minutes)} min` : `há ${Math.round(minutes / 30) / 2} h`.replace(".", ",")}</span>}
        <small>
          Escurecido: sem radar. <a href="https://www.rainviewer.com/">Dados: RainViewer</a>
        </small>
      </p>
    </div>
  );
}
