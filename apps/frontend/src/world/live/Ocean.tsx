import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { fetchBuoys } from "../../lib/api";
import { prefersReducedMotion } from "../../lib/math";
import { Buoy, mapPoint } from "../../lib/planet";
import { ago } from "../../lib/worldEvents";
import { BackButton } from "../BackButton";
import { isNight } from "../night";
import { Badge } from "./Badge";
import { LiveProps } from "./live";

const darkIn = ({ latitude, longitude, takenAt }: Buoy) => isNight(latitude, longitude, Date.parse(takenAt));
const decimal = (value: number) => value.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
/** Pixels por segundo enquanto ninguém arrasta. */
const DRIFT = 14;

/** Seis fotos lado a lado formam a volta completa em torno da boia. Anda sozinha até alguém arrastar. */
function Around({ buoy }: { buoy: Buoy }) {
  const ref = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    const view = ref.current!;
    if (status !== "ready" || prefersReducedMotion()) return;
    let frame = 0;
    let last = performance.now();
    let at = view.scrollLeft;
    const step = (now: number) => {
      at += ((now - last) / 1000) * DRIFT;
      last = now;
      view.scrollLeft = at;
      if (at < view.scrollWidth - view.clientWidth) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    const stop = () => cancelAnimationFrame(frame);
    const events = ["pointerdown", "touchstart", "wheel", "keydown"] as const;
    events.forEach((name) => view.addEventListener(name, stop, { passive: true }));
    return () => {
      stop();
      events.forEach((name) => view.removeEventListener(name, stop));
    };
  }, [status]);

  // No celular a rolagem já é do dedo; com o mouse, arrastar também funciona.
  const drag = (event: React.PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    const view = ref.current!;
    const [x, from] = [event.clientX, view.scrollLeft];
    const move = ({ clientX }: PointerEvent) => (view.scrollLeft = from + x - clientX);
    addEventListener("pointermove", move);
    addEventListener("pointerup", () => removeEventListener("pointermove", move), { once: true });
  };

  return (
    <div className="buoy-view" ref={ref} tabIndex={0} role="group" aria-label="Vista em volta da boia. Arraste para os lados." onPointerDown={drag}>
      {status !== "failed" && (
        <img
          src={buoy.image}
          alt={`O mar em volta da boia, a ${buoy.title.replace("Mar a ", "")}`}
          draggable={false}
          referrerPolicy="no-referrer"
          onLoad={() => setStatus("ready")}
          onError={() => setStatus("failed")}
        />
      )}
      {status !== "ready" && <p role="status">{status === "failed" ? "A foto desta boia não carregou agora." : "Buscando a foto no mar…"}</p>}
    </div>
  );
}

export function Ocean({ picked, now, onPick, onPoints }: LiveProps) {
  const { data: buoys, isError } = useQuery({
    queryKey: ["buoys"],
    queryFn: ({ signal }) => fetchBuoys(signal),
    staleTime: 10 * 60_000,
    refetchInterval: 10 * 60_000
  });
  const sorted = useMemo(() => [...(buoys ?? [])].sort((a, b) => Number(darkIn(a)) - Number(darkIn(b)) || (b.waveMeters ?? 0) - (a.waveMeters ?? 0)), [buoys]);
  useEffect(() => onPoints(sorted.map((buoy) => mapPoint(buoy, buoy.id, buoy.title, "buoy"))), [sorted, onPoints]);

  const buoy = sorted.find(({ id }) => id === picked);
  if (buoy) {
    const facts = [
      buoy.waveMeters !== undefined && ["Ondas", `${decimal(buoy.waveMeters)} m`],
      buoy.waterCelsius !== undefined && ["Água", `${Math.round(buoy.waterCelsius)}°`],
      buoy.airCelsius !== undefined && ["Ar", `${Math.round(buoy.airCelsius)}°`],
      buoy.windKmh !== undefined && ["Vento", `${buoy.windKmh} km/h`]
    ].filter((fact) => fact !== false);
    const next = sorted[(sorted.indexOf(buoy) + 1) % sorted.length]!;
    return (
      <div className="event-detail camera-detail">
        <BackButton onBack={() => onPick()} label="Todas as boias" />
        <Around key={buoy.image} buoy={buoy} />
        <h2>{buoy.title}</h2>
        <p>
          {buoy.place && `${buoy.place}. `}Foto tirada {ago(buoy.takenAt, now)}
          {darkIn(buoy) && ", já de noite lá"}. Arraste para olhar em volta.
        </p>
        {facts.length > 0 && (
          <dl className="facts">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="buttons">
          <button type="button" className="pill" onClick={() => onPick(next.id)}>
            Outra boia
          </button>
        </div>
        <p className="note">Fotos e medições da NOAA, o serviço de oceanos dos Estados Unidos.</p>
      </div>
    );
  }
  if (!buoys) {
    return (
      <p className="empty" role="status">
        {isError ? "As boias não responderam agora. Tente de novo daqui a pouco." : "Procurando as boias…"}
      </p>
    );
  }
  return (
    <>
      <p className="what-if-intro">Boias no mar aberto que fotografam tudo em volta. Toque em uma para olhar o horizonte.</p>
      <ul className="events">
        {sorted.map((option) => (
          <li key={option.id}>
            <button type="button" onClick={() => onPick(option.id)}>
              <Badge kind="buoy" />
              <span>
                <b>{option.title}</b>
                {option.place && <small>{option.place}</small>}
                <small>
                  {[option.waveMeters !== undefined && `Ondas de ${decimal(option.waveMeters)} m`, darkIn(option) && "noite na foto"].filter(Boolean).join(", ") || `Foto ${ago(option.takenAt, now)}`}
                </small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
