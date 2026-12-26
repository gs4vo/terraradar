import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { cityAt, waveTo } from "./lib/api";
import { deviceToken, usePresence } from "./lib/people";
import { Person } from "./lib/planet";

const SHOWN = 12_000;

function Wave({ from, onDone }: { from: Person; onDone: () => void }) {
  const [answered, setAnswered] = useState(false);
  const { data: place } = useQuery({
    queryKey: ["cityAt", from.latitude, from.longitude],
    queryFn: () => cityAt(from.latitude, from.longitude),
    staleTime: Infinity,
    retry: false
  });
  useEffect(() => {
    const timer = setTimeout(onDone, answered ? 2000 : SHOWN);
    return () => clearTimeout(timer);
  }, [onDone, answered]);
  return (
    <div className="wave-toast" role="status">
      <p>
        <b>Alguém acenou para você</b>
        {place && <small>Da região de {[place.name, place.country].filter(Boolean).join(", ")}</small>}
      </p>
      <button
        type="button"
        className="pill"
        disabled={answered}
        onClick={() => {
          setAnswered(true);
          waveTo(deviceToken(), from.id).catch(() => undefined);
        }}
      >
        {answered ? "Enviado" : "Acenar de volta"}
      </button>
    </div>
  );
}

/** Os acenos que chegam, em qualquer tela, um de cada vez. */
export function Waves() {
  const { data } = usePresence();
  const [queue, setQueue] = useState<Person[]>([]);
  const [handled, setHandled] = useState<typeof data>();
  if (data && data !== handled) {
    setHandled(data);
    if (data.waves.length > 0) setQueue([...queue, ...data.waves]);
  }
  const [first] = queue;
  const [done] = useState(() => () => setQueue((current) => current.slice(1)));
  return first ? <Wave key={`${first.id}-${queue.length}`} from={first} onDone={done} /> : null;
}
