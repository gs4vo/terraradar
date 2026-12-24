import { WorldEvent } from "../lib/types";
import { eventColor, KINDS, magnitudeText } from "../lib/worldEvents";

export function EventBadge({ event }: { event: WorldEvent }) {
  return (
    <span className="badge" data-level={event.kind === "alert" ? event.level : undefined} style={{ background: eventColor(event) }} aria-hidden="true">
      {event.kind === "quake" ? (
        magnitudeText(event.magnitude)
      ) : (
        <svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: KINDS[event.kind].symbol }} />
      )}
    </span>
  );
}
