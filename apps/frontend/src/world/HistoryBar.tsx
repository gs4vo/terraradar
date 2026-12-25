import { useEffect, useState } from "react";
import { WorldHistory } from "../lib/history";
import { prefersReducedMotion } from "../lib/math";

const HOUR = 3_600_000;
const FRAME_MS = 100;
/** O mês inteiro passa em meio minuto. */
const FRAMES = 300;

interface Props {
  history?: WorldHistory;
  failed: boolean;
  /** Momento de um evento escolhido na lista: o filme para nele. */
  jump?: number;
  onAt: (at: number) => void;
}

/** O filme dos últimos 30 dias: dá para deixar passar ou arrastar. */
export function HistoryBar({ history, failed, jump, onAt }: Props) {
  if (!history) {
    return (
      <div className="film-bar legend-bar">
        <p role="status">
          <b>{failed ? "O histórico não respondeu agora" : "Buscando os últimos 30 dias…"}</b>
        </p>
      </div>
    );
  }
  return <Player key={jump ?? "start"} history={history} jump={jump} onAt={onAt} />;
}

function Player({ history: { from, to }, jump, onAt }: { history: WorldHistory; jump?: number; onAt: (at: number) => void }) {
  const [at, setAt] = useState(jump ? Math.min(to, jump + HOUR) : from);
  const [playing, setPlaying] = useState(jump === undefined && !prefersReducedMotion());

  useEffect(() => onAt(at), [onAt, at]);
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setAt((current) => Math.min(to, current + (to - from) / FRAMES)), FRAME_MS);
    return () => clearInterval(timer);
  }, [playing, from, to]);
  const over = at >= to;
  const running = playing && !over;

  const toggle = () => {
    if (over) setAt(from);
    setPlaying(!running);
  };
  const day = new Date(at).toLocaleDateString("pt-BR", { day: "numeric", month: "long" });
  return (
    <div className="film-bar history-bar">
      <button type="button" onClick={toggle} aria-label={running ? "Parar" : "Ver os últimos 30 dias"}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d={running ? "M4 2h3v12H4zM9 2h3v12H9z" : "M4 2l10 6-10 6z"} />
        </svg>
      </button>
      <div>
        <b>{over ? "Agora" : day}</b>
        <input
          type="range"
          min={from}
          max={to}
          step={HOUR}
          value={at}
          aria-label="Dia mostrado no mapa"
          aria-valuetext={day}
          onChange={(event) => {
            setPlaying(false);
            setAt(Number(event.target.value));
          }}
        />
      </div>
    </div>
  );
}
