import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { fetchGround, fetchTrace } from "../../lib/api";
import { prefersReducedMotion } from "../../lib/math";
import { GroundStation, groundText, mapPoint } from "../../lib/planet";
import { BackButton } from "../BackButton";
import { Badge } from "./Badge";
import { LiveProps } from "./live";

/** O traço anda atrás do agora: os dados chegam em pedaços de até um minuto. */
const DELAY = 110_000;
const WINDOW = 45_000;
const SHAKING = 2.5;
const kindOf = ({ level }: GroundStation) => (level >= SHAKING ? "shaking" : "ground");

interface Sample {
  at: number;
  value: number;
}

/** O papel do sismógrafo, andando sem parar. */
function Trace({ station }: { station: GroundStation }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    const canvas = ref.current!;
    const abort = new AbortController();
    let samples: Sample[] = [];
    let last = 0;
    let skew = 0;
    let timer = 0;
    let frame = 0;
    let scale = 0;
    let usual = 1;

    const load = async () => {
      try {
        const { now, rate, chunks } = await fetchTrace(station.id, last, abort.signal);
        skew = now - Date.now();
        for (const { at, values } of chunks) samples.push(...values.map((value, i) => ({ at: at + (i * 1000) / rate, value })));
        last = chunks.at(-1)?.at ?? last;
        samples = samples.filter(({ at }) => at > now - DELAY - 3 * WINDOW);
        const sizes = samples.map(({ value }) => Math.abs(value)).sort((a, b) => a - b);
        usual = sizes[Math.floor(sizes.length / 2)] || 1;
        if (samples.length > 0) setStatus("ready");
      } catch {
        if (!abort.signal.aborted && samples.length === 0) setStatus("failed");
      }
      if (!abort.signal.aborted) timer = window.setTimeout(() => void load(), document.hidden ? 30_000 : 8000);
    };
    void load();

    const draw = () => {
      const density = Math.min(2, devicePixelRatio || 1);
      const [width, height] = [canvas.clientWidth, canvas.clientHeight];
      if (canvas.width !== width * density) {
        canvas.width = width * density;
        canvas.height = height * density;
      }
      const g = canvas.getContext("2d")!;
      g.setTransform(density, 0, 0, density, 0, 0);
      g.clearRect(0, 0, width, height);
      const end = Date.now() + skew - DELAY;
      const shown = samples.filter(({ at }) => at > end - WINDOW && at <= end);
      // O balanço de sempre ocupa pouco do papel: só um tremor de verdade enche a tela.
      const target = Math.max(usual * 14, ...shown.map(({ value }) => Math.abs(value)));
      scale = scale === 0 ? target : scale + (target - scale) * 0.08;
      const x = (at: number) => ((at - end + WINDOW) / WINDOW) * (width - 16);
      const y = (value: number) => height / 2 - (value / scale) * (height / 2 - 10);
      g.strokeStyle = "#ffffff1f";
      g.lineWidth = 1;
      for (let second = Math.ceil((end - WINDOW) / 5000) * 5000; second < end; second += 5000) {
        g.beginPath();
        g.moveTo(x(second), 0);
        g.lineTo(x(second), height);
        g.stroke();
      }
      g.strokeStyle = "#ffd257";
      g.lineWidth = 1.8;
      g.lineJoin = "round";
      g.beginPath();
      shown.forEach(({ at, value }, i) => (i > 0 && at - shown[i - 1]!.at < 1000 ? g.lineTo(x(at), y(value)) : g.moveTo(x(at), y(value))));
      g.stroke();
      const tip = shown.at(-1);
      if (tip) {
        g.fillStyle = "#ff5a4a";
        g.beginPath();
        g.arc(x(tip.at), y(tip.value), 4.5, 0, Math.PI * 2);
        g.fill();
      }
    };
    const still = prefersReducedMotion();
    const step = () => {
      if (canvas.offsetParent) draw();
      if (!still) frame = requestAnimationFrame(step);
    };
    step();
    const slow = still ? window.setInterval(step, 5000) : 0;
    return () => {
      abort.abort();
      clearTimeout(timer);
      clearInterval(slow);
      cancelAnimationFrame(frame);
    };
  }, [station.id]);

  return (
    <div className="ground-trace">
      <canvas ref={ref} role="img" aria-label={`Traço do sismógrafo de ${station.name}. ${groundText(station.level)}.`} />
      {status !== "ready" && <p role="status">{status === "failed" ? "Este sismógrafo não respondeu agora." : "Encostando o ouvido no chão…"}</p>}
    </div>
  );
}

export function Ground({ picked, onPick, onPoints }: LiveProps) {
  const { data, isError } = useQuery({
    queryKey: ["ground"],
    queryFn: ({ signal }) => fetchGround(signal),
    // O servidor só liga os sismógrafos quando alguém olha: as primeiras respostas vêm incompletas.
    refetchInterval: (query) => ((query.state.data?.stations.length ?? 0) < 10 ? 3000 : 12_000)
  });
  const stations = useMemo(() => [...(data?.stations ?? [])].sort((a, b) => Number(b.level >= SHAKING) - Number(a.level >= SHAKING)), [data]);
  useEffect(() => onPoints(stations.map((station) => mapPoint(station, station.id, station.name, kindOf(station)))), [stations, onPoints]);

  const station = stations.find(({ id }) => id === picked);
  if (station) {
    return (
      <div className="event-detail camera-detail">
        <BackButton onBack={() => onPick()} label="Todos os lugares" />
        <Trace key={station.id} station={station} />
        <h2>{station.name}</h2>
        <p>{station.place}</p>
        <p>
          <b>{groundText(station.level)}.</b> {station.about}
        </p>
        <p className="note">
          O traço chega com cerca de dois minutos de atraso. Mesmo sem terremoto o chão nunca para: as ondas do mar, o vento e o trânsito mexem
          com ele. Redes GEOFON (Alemanha) e EarthScope (Estados Unidos).
        </p>
      </div>
    );
  }
  if (stations.length === 0) {
    return (
      <p className="empty" role="status">
        {isError ? "Os sismógrafos não responderam agora. Tente de novo daqui a pouco." : "Ligando os sismógrafos…"}
      </p>
    );
  }
  return (
    <>
      <p className="what-if-intro">O chão tremendo agora em lugares do mundo todo. Toque em um para ver o aparelho riscando.</p>
      <ul className="events">
        {stations.map((option) => (
          <li key={option.id}>
            <button type="button" onClick={() => onPick(option.id)}>
              <Badge kind={kindOf(option)} />
              <span>
                <b>{option.name}</b>
                <small>{option.place}</small>
                <small>{groundText(option.level)}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
