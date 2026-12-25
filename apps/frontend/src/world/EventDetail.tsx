import { ReactNode } from "react";
import { WorldEvent } from "../lib/types";
import { facts, KINDS, subtitle } from "../lib/worldEvents";
import { AlertText } from "../weather/AlertText";
import { BackButton } from "./BackButton";
import { EventBadge } from "./EventBadge";

interface Props {
  event: WorldEvent;
  all: WorldEvent[];
  now: number;
  backLabel?: string;
  onBack: () => void;
  children?: ReactNode;
  /** Depois dos dados e das orientações de segurança. */
  after?: ReactNode;
}

export function EventDetail({ event, all, now, backLabel, onBack, children, after }: Props) {
  return (
    <div className="event-detail">
      <BackButton onBack={onBack} label={backLabel} />
      <div className="event-title">
        <EventBadge event={event} />
        <div>
          <h2>{event.title}</h2>
          <p>{subtitle(event)}</p>
        </div>
      </div>
      {children}
      <dl className="facts">
        {facts(event, all, now).map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {event.kind === "alert" && (
        <div className="alert">
          <AlertText risks={event.risks ?? []} advice={event.advice ?? []} />
        </div>
      )}
      {event.kind === "tsunami" && (
        <p>
          Este aviso vem dos centros dos Estados Unidos, que cobrem o Pacífico, o Caribe e a América do Norte. Quem está
          no litoral da região deve seguir as autoridades locais.
        </p>
      )}
      {after}
      <a href={event.url} target="_blank" rel="noopener noreferrer">
        Ver na fonte ({KINDS[event.kind].source})
      </a>
    </div>
  );
}
