import { useState } from "react";
import { Highlight } from "../lib/grouping";
import { WorldEvent } from "../lib/types";
import { stamp, subtitle } from "../lib/worldEvents";
import { EventBadge } from "./EventBadge";
import { Reel } from "./Reel";

interface Props {
  list: Highlight[];
  now: number;
  onShow: (event: WorldEvent) => void;
  onPick: (event: WorldEvent) => void;
}

/** O que mais chama a atenção agora, um de cada tipo. Passar para o lado vira o globo. */
export function Highlights({ list, now, onShow, onPick }: Props) {
  const [currentId, setCurrentId] = useState<string>();
  const index = Math.max(0, list.findIndex(({ event }) => event.id === currentId));
  return (
    <div className="highlights">
      <Reel
        className="highlights-reel"
        label="Destaques de agora"
        index={index}
        onSettle={(at) => {
          const next = list[at];
          if (!next) return;
          setCurrentId(next.event.id);
          onShow(next.event);
        }}
      >
        {list.map(({ event }) => (
          <button key={event.id} type="button" onClick={() => onPick(event)}>
            <EventBadge event={event} />
            <span>
              <b>{event.title}</b>
              <small>{subtitle(event)}</small>
              <small>{stamp(event, now)}</small>
            </span>
          </button>
        ))}
      </Reel>
      <p className="reel-dots" aria-hidden="true">
        {list.map(({ event }, i) => (
          <i key={event.id} data-on={i === index || undefined} />
        ))}
      </p>
    </div>
  );
}
