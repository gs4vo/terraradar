import { WorldEvent } from "../lib/types";
import { facts, subtitle } from "../lib/worldEvents";
import { EventBadge } from "./EventBadge";

interface Props {
  event: WorldEvent;
  all: WorldEvent[];
  now: number;
  onBack: () => void;
}

export function EventDetail({ event, all, now, onBack }: Props) {
  return (
    <div className="event-detail">
      <button type="button" className="back-button" onClick={onBack}>
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M12 4l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
        Todos os eventos
      </button>
      <div className="event-title">
        <EventBadge event={event} />
        <div>
          <h2>{event.title}</h2>
          <p>{subtitle(event)}</p>
        </div>
      </div>
      <dl className="facts">
        {facts(event, all, now).map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <a href={event.url} target="_blank" rel="noopener noreferrer">
        Ver na fonte ({event.kind === "quake" ? "USGS" : "NASA"})
      </a>
    </div>
  );
}
