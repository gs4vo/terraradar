import { useRef, useState } from "react";
import { ago, Story } from "../lib/news";

interface Props {
  story: Story;
  eager: boolean;
  saved: boolean;
  onSave: (only?: "save") => void;
  onOpen: () => void;
  onSend: () => void;
}

const DOUBLE_TAP = 320;

export function StoryCard({ story, eager, saved, onSave, onOpen, onSend }: Props) {
  const [broken, setBroken] = useState(false);
  const [now] = useState(() => Date.now());
  const lastTap = useRef(0);
  const photo = story.image && !broken ? story.image : undefined;
  const papers = story.reports.length;
  const only = papers === 1 ? story.reports[0]!.source : undefined;

  return (
    <article
      className={photo ? "story" : "story story-plain"}
      data-id={story.id}
      data-topic={story.topics[0]}
      onPointerUp={(event) => {
        if ((event.target as Element).closest("button")) return;
        const double = event.timeStamp - lastTap.current < DOUBLE_TAP;
        lastTap.current = double ? 0 : event.timeStamp;
        if (double) onSave("save");
      }}
    >
      {photo && (
        <div className="story-photo">
          {/* Sem o endereço da página: o jornal só fica sabendo que alguém baixou a foto. */}
          <img src={photo} alt="" loading={eager ? "eager" : "lazy"} decoding="async" referrerPolicy="no-referrer" draggable={false} onError={() => setBroken(true)} />
        </div>
      )}
      <div className="story-text">
        {story.place && <p className="story-place">{story.place}</p>}
        <h2>{story.title}</h2>
        {story.summary && <p className="story-summary">{story.summary}</p>}
        <button type="button" className="story-more" onClick={onOpen}>
          {papers > 1 ? "Ver como cada jornal contou" : "Ler mais"}
        </button>
        <p className="story-meta">
          {[only, ago(story.at, now)].filter(Boolean).join(", ")}
          {photo && (story.credit === only ? ". Foto do jornal" : `. Foto: ${story.credit}`)}
        </p>
      </div>
      <div className="story-actions">
        <button type="button" aria-pressed={saved} onClick={() => onSave()}>
          <i>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 4h12v16l-6-4.5L6 20z" />
            </svg>
          </i>
          Salvar
        </button>
        <button type="button" onClick={onOpen}>
          <i>{papers}</i>
          {papers > 1 ? "jornais" : "jornal"}
        </button>
        <button type="button" onClick={onSend}>
          <i>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M21 3 10 14M21 3l-7 18-4-7-7-4z" />
            </svg>
          </i>
          Enviar
        </button>
      </div>
    </article>
  );
}
