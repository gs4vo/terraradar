import { ReactNode, useEffect, useState } from "react";
import { Film } from "../../lib/film";
import { hourText, prefersReducedMotion } from "../../lib/math";

const FRAME_MS = 700;
/** A última imagem, a de agora, fica mais tempo na tela. */
const LAST_FRAME_MS = 2000;

interface FilmProps {
  film?: Film;
  failed: string | false;
  label: string;
  /** Com a tela escondida, o filme espera. */
  paused: boolean;
  onFrame: (index: number) => void;
  onPreload: () => Promise<void>;
}

const savesData = () => (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;

/** O filme das últimas horas: começa sozinho e dá para arrastar. */
export function FilmControl({ film, ...props }: FilmProps) {
  if (!film) {
    return (
      <p className="film empty-film" role="status">
        {props.failed || "Buscando as imagens…"}
      </p>
    );
  }
  return <Player {...props} film={film} />;
}

function Player({ film, label, paused, onFrame, onPreload }: FilmProps & { film: Film }) {
  const last = film.frames.length - 1;
  const [state, setState] = useState<"still" | "loading" | "playing">(() => (prefersReducedMotion() || savesData() ? "still" : "loading"));
  const [index, setIndex] = useState(last);
  const shown = Math.min(index, last);

  useEffect(() => onFrame(shown), [onFrame, shown, film]);
  useEffect(() => {
    if (state !== "loading") return;
    let left = false;
    // Todas as imagens primeiro: assim o filme não pisca.
    void onPreload().then(() => {
      if (left) return;
      setIndex((current) => (current >= last ? 0 : current));
      setState("playing");
    });
    return () => {
      left = true;
    };
  }, [state, last, onPreload]);
  useEffect(() => {
    if (state !== "playing" || paused) return;
    const timer = setTimeout(() => setIndex(shown >= last ? 0 : shown + 1), shown >= last ? LAST_FRAME_MS : FRAME_MS);
    return () => clearTimeout(timer);
  }, [state, shown, last, paused]);

  const time = hourText(film.frames[shown]!.time);
  return (
    <div className="film">
      <button type="button" aria-label={state === "still" ? "Ver as últimas horas" : "Pausar"} onClick={() => setState(state === "still" ? "loading" : "still")}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={state === "still" ? "M8 5v14l12-7z" : "M6 5h4v14H6zM14 5h4v14h-4z"} />
        </svg>
      </button>
      <div>
        <p>
          <b>{time}</b>
          <span>{state === "loading" ? "carregando o filme…" : label}</span>
        </p>
        <input
          type="range"
          min={0}
          max={last}
          step={1}
          value={shown}
          aria-label="Horário da imagem"
          aria-valuetext={time}
          onChange={(event) => {
            setState("still");
            setIndex(Number(event.target.value));
          }}
        />
      </div>
    </div>
  );
}

export function Scale({ colors, labels }: { colors: string; labels: string[] }) {
  return (
    <div className="scale">
      <i style={{ background: colors }} />
      <p>
        {labels.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </p>
    </div>
  );
}

/** O alto de cada painel: de que se trata, o que importa e um detalhe. */
export function PanelHead({ kicker, title, unit, children, side }: { kicker: string; title: string; unit?: string; children?: ReactNode; side?: ReactNode }) {
  return (
    <div className="panel-head">
      <div>
        <p>{kicker}</p>
        <h2 className={unit !== undefined ? "figure" : undefined}>
          {title}
          {unit && <small>{unit}</small>}
        </h2>
        {children && <p>{children}</p>}
      </div>
      {side}
    </div>
  );
}

export function PlaceCard({ value, unit, color, name, place, extra, sea, onClick }: { value: string; unit: string; color: string; name: string; place: string; extra?: string; sea?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={sea ? "place-card beach-card" : "place-card"} style={{ "--w": color } as React.CSSProperties} onClick={onClick}>
      <b style={sea ? undefined : { color }}>
        {value}
        <small>{unit}</small>
      </b>
      <span>
        {name}
        <small>{place}</small>
        {extra && <small>{extra}</small>}
      </span>
    </button>
  );
}
