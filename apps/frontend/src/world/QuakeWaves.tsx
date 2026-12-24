import { useEffect, useState } from "react";
import { prefersReducedMotion } from "../lib/math";
import { City, WorldEvent } from "../lib/types";
import { arrivals, LAST_MINUTE } from "../lib/waves";

const MINUTE = 60_000;
/** No replay, cada minuto da viagem passa em um quinto de segundo. */
const REPLAY_MINUTE_MS = 200;
/** Continua um pouco depois de a onda passar pela cidade. */
const AFTER = 6;

interface Props {
  quake: WorldEvent;
  city: City;
  /** Minutos depois do tremor que o mapa deve mostrar; undefined apaga as ondas. */
  onMinute: (minute: number | undefined, replaying: boolean) => void;
}

const clock = (time: number) => new Date(time).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

function countdown(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(seconds / 60)} min ${String(seconds % 60).padStart(2, "0")} s`;
}

export function QuakeWaves({ quake, city, onMinute }: Props) {
  const [now, setNow] = useState(() => Date.now());
  const [replay, setReplay] = useState<number>();
  const start = Date.parse(quake.time);
  const live = now - start < LAST_MINUTE * MINUTE;
  const { fast, slow, near } = arrivals(quake, city);

  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [live]);

  const running = replay !== undefined;
  const last = Math.min(LAST_MINUTE, Math.max(12, (slow - start) / MINUTE + AFTER));
  useEffect(() => {
    if (!running) return;
    const began = performance.now();
    let frame = requestAnimationFrame(function step(time) {
      const minute = (time - began) / REPLAY_MINUTE_MS;
      if (minute >= last) return setReplay(undefined);
      setReplay(Math.max(0, minute));
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [running, last]);

  const minute = replay ?? (live ? (now - start) / MINUTE : undefined);
  useEffect(() => onMinute(minute, running), [minute, running, onMinute]);
  useEffect(() => () => onMinute(undefined, false), [onMinute]);

  return (
    <section className="quake-waves">
      <h3>As ondas deste terremoto</h3>
      {!prefersReducedMotion() && (
        <button
          type="button"
          className="pill"
          onClick={() => setReplay(running ? undefined : 0)}
        >
          {running ? `Parar (${Math.round(replay)} min depois)` : "Ver as ondas se espalhando"}
        </button>
      )}
      {near ? (
        <p>Foi perto de {city.name}: as ondas chegaram em poucos minutos, e pode ter dado para sentir.</p>
      ) : now < slow ? (
        <p>
          As ondas mais fortes passam embaixo de {city.name} em <b className="countdown">{countdown(slow - now)}</b>, por volta das {clock(slow)}. As primeiras{" "}
          {now < fast ? "chegam" : "passaram"} às {clock(fast)}.
        </p>
      ) : (
        <p>
          Elas atravessaram a Terra e passaram embaixo de {city.name}: as primeiras {Math.round((fast - start) / MINUTE)} minutos depois do tremor, e as mais fortes{" "}
          {Math.round((slow - start) / MINUTE)} minutos depois, às {clock(slow)}.
        </p>
      )}
      {!near && <p>Ninguém sente: só aparelhos percebem. Os horários são aproximados.</p>}
    </section>
  );
}
