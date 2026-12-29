import { ReactNode } from "react";
import { WorldEvent } from "../lib/types";
import { eventColor, facts, KINDS, magnitudeText, subtitle } from "../lib/worldEvents";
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

/** O número que resume o evento, quando há um. */
function figure(event: WorldEvent): [value: string, unit?: string] | undefined {
  if (event.kind === "quake" && event.magnitude !== undefined) return [magnitudeText(event.magnitude)];
  if (event.kind === "storm" && event.windKmh && !event.ended) return [String(event.windKmh), "km/h"];
  if (event.kind === "fire" && event.hectares) return [Math.round(event.hectares).toLocaleString("pt-BR"), "ha"];
  return undefined;
}

export function EventDetail({ event, all, now, backLabel, onBack, children, after }: Props) {
  const big = figure(event);
  return (
    <div className="event-detail">
      <BackButton onBack={onBack} label={backLabel} />
      <div className="event-title">
        <div>
          <h2>{event.title}</h2>
          <p>{subtitle(event)}</p>
        </div>
        {big ? (
          <strong style={{ color: eventColor(event) }}>
            {big[0]}
            {big[1] && <small>{big[1]}</small>}
          </strong>
        ) : (
          <EventBadge event={event} />
        )}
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
