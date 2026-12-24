import { useEffect, useRef, useState } from "react";
import { Story } from "../lib/today";
import { magnitudeText } from "../lib/worldEvents";

const SWIPE = 40;

interface Props {
  stories: Story[];
  index: number;
  onIndex: (index: number) => void;
  onShare: () => void;
  onClose: () => void;
}

/** O resumo do dia em cartões: o globo vira para cada assunto, e o próximo vem sozinho. */
export function Stories({ stories, index, onIndex, onShare, onClose }: Props) {
  const [paused, setPaused] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const start = useRef<number>(undefined);
  const story = stories[index]!;
  const last = stories.length - 1;
  const magnitude = "event" in Object(story.place) ? (story.place as { event: { magnitude?: number } }).event.magnitude : undefined;

  useEffect(() => cardRef.current?.focus(), []);
  const go = (step: number) => {
    const next = index + step;
    if (next >= 0 && next <= last) onIndex(next);
  };

  return (
    <section
      ref={cardRef}
      className="stories"
      tabIndex={-1}
      aria-label="A Terra hoje"
      data-paused={paused || undefined}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") go(1);
        if (event.key === "ArrowLeft") go(-1);
        if (event.key === "Escape") onClose();
      }}
      onPointerDown={(event) => (start.current = event.clientX)}
      onPointerUp={(event) => {
        const moved = event.clientX - (start.current ?? event.clientX);
        if (Math.abs(moved) > SWIPE) go(moved < 0 ? 1 : -1);
      }}
    >
      <div className="stories-progress" aria-hidden="true">
        {stories.map(({ id }, position) => (
          <i key={id} data-done={position < index || undefined}>
            {position === index && <b key={index} onAnimationEnd={() => go(1)} />}
          </i>
        ))}
      </div>
      <header>
        <button type="button" onClick={() => setPaused(!paused)}>
          {paused ? "Continuar" : "Pausar"}
        </button>
        <button type="button" onClick={onShare}>
          Compartilhar
        </button>
        <button type="button" onClick={onClose}>
          Fechar
        </button>
      </header>
      <div className="story" key={story.id} aria-live={paused ? "polite" : "off"}>
        <span className="badge" style={{ background: story.color }} aria-hidden="true">
          {story.symbol ? <svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: story.symbol }} /> : magnitudeText(magnitude)}
        </span>
        <div>
          <p className="story-kicker">{story.kicker}</p>
          <h2>{story.title}</h2>
          <p>{story.text}</p>
        </div>
      </div>
      <footer>
        <button type="button" onClick={() => go(-1)} disabled={index === 0}>
          Anterior
        </button>
        <span>
          {index + 1} de {stories.length}
        </span>
        <button type="button" className="pill" onClick={() => (index === last ? onClose() : go(1))}>
          {index === last ? "Ver o mapa" : "Próximo"}
        </button>
      </footer>
    </section>
  );
}
