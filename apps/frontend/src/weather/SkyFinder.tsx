import { useQuery } from "@tanstack/react-query";
import geomagnetism from "geomagnetism";
import { useEffect, useRef, useState } from "react";
import { fetchSky } from "../lib/api";
import { compassName, Direction, moonDirection, overheadDirection, project, starDirection, sunDirection, toDirection, toVector, Vector, View, viewTo } from "../lib/astro";
import { moonAt, moonPath } from "../lib/moon";
import { Aim, followSensor } from "../lib/sensor";
import { FIGURES, STARS } from "../lib/stars";
import { stationAt } from "../lib/station";
import { City, StationPoint } from "../lib/types";
import { mixColor } from "../scene/sky";

const TARGETS = [
  ["sun", "Sol"],
  ["moon", "Lua"],
  ["station", "Estação Espacial"]
] as const;
type Target = (typeof TARGETS)[number][0];

const RAD = Math.PI / 180;
const FONT = '"Figtree Variable", system-ui, sans-serif';
/** O rodapé cobre esta altura: o centro do olhar fica no meio do que sobra. */
const FOOTER = 160;
/** Perto assim do centro da tela, já está achado. */
const FOUND = 7;

const heightName = (altitude: number) =>
  altitude < 15 ? "perto do horizonte" : altitude < 35 ? "a um terço da altura do céu" : altitude < 60 ? "a meia altura do céu" : altitude < 78 ? "bem no alto" : "quase em cima de você";

function sentence(target: Target, direction: Direction | undefined): string {
  if (!direction) return target === "station" ? "Sem a posição da Estação agora." : "";
  const side = compassName(direction.azimuth);
  if (direction.altitude < 0) {
    return target === "station"
      ? `Está do outro lado da curva da Terra, para o lado ${side}. Ela dá uma volta a cada 93 minutos.`
      : `Está abaixo do horizonte, para o lado ${side}.`;
  }
  return `Olhe para o ${side}, ${heightName(direction.altitude)}.`;
}

/** O céu desenhado ao redor da pessoa: virar o celular vira a vista. Sem sensor, dá para arrastar. */
export default function SkyFinder({ city, aim, onClose }: { city: City; aim: Aim; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [target, setTarget] = useState<Target>(() => (sunDirection(city, Date.now()).altitude > 0 ? "sun" : "moon"));
  const [sensing, setSensing] = useState(false);
  const [text, setText] = useState("");
  const [found, setFound] = useState(false);
  const { data: sky } = useQuery({ queryKey: ["sky"], queryFn: ({ signal }) => fetchSky(signal), staleTime: 10 * 60_000 });
  const live = useRef<{ target: Target; station: StationPoint[] }>({ target, station: [] });
  useEffect(() => void (live.current = { target, station: sky?.station ?? [] }));

  useEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const g = canvas.getContext("2d")!;
    // A bússola aponta para o norte magnético, que no Brasil fica uns 20 graus longe do verdadeiro.
    const { decl } = geomagnetism.model(new Date(), { allowOutOfBoundsModel: true }).point([city.latitude, city.longitude]);
    let sensed: View | undefined;
    /** Quanto a pessoa virou a vista com o dedo. */
    let turned = 0;
    const start = Date.now();
    const first = live.current.target === "sun" ? sunDirection(city, start) : moonDirection(city, start);
    const looking: Direction = { azimuth: first.azimuth - 8, altitude: 14 };
    const stop = aim === "sensor" ? followSensor((view) => {
      if (!sensed) setSensing(true);
      sensed = view;
    }) : undefined;

    const spin = (view: View, degrees: number): View => {
      const [c, s] = [Math.cos(degrees * RAD), Math.sin(degrees * RAD)];
      const turn = ([x, y, z]: Vector): Vector => [x * c + y * s, y * c - x * s, z];
      return { right: turn(view.right), up: turn(view.up), look: turn(view.look) };
    };

    let frame = 0;
    const draw = () => {
      const now = Date.now();
      const density = Math.min(2, devicePixelRatio || 1);
      const [width, height] = [canvas.clientWidth, canvas.clientHeight];
      if (canvas.width !== Math.round(width * density) || canvas.height !== Math.round(height * density)) {
        canvas.width = Math.round(width * density);
        canvas.height = Math.round(height * density);
      }
      const focal = Math.max(width, height) / 2 / Math.tan(32 * RAD);
      const view = sensed ? spin(sensed, decl + turned) : viewTo(looking);
      const sun = sunDirection(city, now);
      const moon = moonDirection(city, now);
      const point = stationAt(live.current.station, now);
      const places: Record<Target, Direction | undefined> = { sun, moon, station: point && overheadDirection(city, point) };

      g.setTransform(density, 0, 0, density, 0, 0);
      const light = Math.max(0, Math.min(1, (sun.altitude + 12) / 14));
      g.fillStyle = mixColor("#10133a", "#4a9ad8", light);
      g.fillRect(0, 0, width, height);
      g.translate(width / 2, (height - FOOTER) / 2);

      const spot = (vector: Vector) => {
        const { x, y, ahead } = project(view, vector);
        return ahead > 0.1 ? ([x * focal, y * focal] as const) : undefined;
      };
      const label = (words: string, x: number, y: number, size = 14, weight = 600) => {
        g.font = `${weight} ${size}px ${FONT}`;
        g.textAlign = "center";
        g.fillText(words, x, y);
      };

      if (light < 0.7) {
        g.globalAlpha = 1 - light;
        g.fillStyle = "#fff";
        for (const star of STARS) {
          const at = spot(toVector(starDirection(city, now, ...star.at)));
          if (!at) continue;
          circle(g, ...at, star.size);
          if (star.name) label(star.name, at[0], at[1] + 18, 12, 500);
        }
        g.strokeStyle = "#ffffff70";
        g.lineWidth = 1.2;
        for (const { name, lines } of FIGURES) {
          const spots = lines.map((line) => line.map((star) => spot(toVector(starDirection(city, now, ...star)))));
          for (const line of spots) {
            g.beginPath();
            line.forEach((at) => at && g.lineTo(...at));
            g.stroke();
            line.forEach((at) => at && circle(g, ...at, 2.2));
          }
          const seen = spots.flat().filter((at) => at !== undefined);
          if (seen.length) label(name, seen.reduce((sum, at) => sum + at[0], 0) / seen.length, Math.max(...seen.map((at) => at[1])) + 20, 13);
        }
        g.globalAlpha = 1;
      }

      drawGround(g, view, focal, Math.hypot(width, height), light);
      for (let azimuth = 0; azimuth < 360; azimuth += 45) {
        const at = spot(toVector({ azimuth, altitude: 0 }));
        if (!at) continue;
        g.fillStyle = azimuth % 90 ? "#ffffffb0" : "#fff";
        label(compassName(azimuth), at[0], at[1] + 24, azimuth % 90 ? 13 : 17, 700);
      }

      const sunSpot = spot(toVector(sun));
      if (sunSpot) {
        g.globalAlpha = sun.altitude < 0 ? 0.45 : 1;
        g.fillStyle = "#fff0b055";
        circle(g, ...sunSpot, 46);
        g.fillStyle = "#ffd257";
        circle(g, ...sunSpot, 27);
        g.fillStyle = "#fff";
        label("Sol", sunSpot[0], sunSpot[1] + 64);
      }
      const moonSpot = spot(toVector(moon));
      if (moonSpot) {
        g.globalAlpha = moon.altitude < 0 ? 0.45 : 1;
        drawMoon(g, moonSpot, brightSide(view, moon, sun), now);
        g.fillStyle = "#fff";
        label("Lua", moonSpot[0], moonSpot[1] + 46);
      }
      const stationSpot = places.station && spot(toVector(places.station));
      if (stationSpot && places.station) {
        g.globalAlpha = places.station.altitude < 0 ? 0.55 : 1;
        g.save();
        g.translate(...stationSpot);
        g.scale(1.7, 1.7);
        g.translate(-12, -12);
        g.strokeStyle = "#fff";
        g.lineWidth = 1.5;
        g.stroke(STATION);
        g.restore();
        g.fillStyle = "#fff";
        label("Estação Espacial", stationSpot[0], stationSpot[1] + 38);
      }
      g.globalAlpha = 1;

      const wanted = places[live.current.target];
      setText(sentence(live.current.target, wanted));
      if (wanted) {
        const { x, y, ahead } = project(view, toVector(wanted));
        const near = ahead > Math.cos(FOUND * RAD);
        setFound(near);
        const inside = ahead > 0.1 && Math.abs(x * focal) < width / 2 - 30 && Math.abs(y * focal) < (height - FOOTER) / 2 - 40;
        if (inside) {
          g.strokeStyle = "#ffd257";
          g.lineWidth = near ? 4 : 2;
          g.beginPath();
          g.arc(x * focal, y * focal, 54, 0, Math.PI * 2);
          g.stroke();
        } else {
          drawArrow(g, Math.atan2(y, x), Math.min(width, height - FOOTER) * 0.36);
        }
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);

    let last: { x: number; y: number } | undefined;
    const down = (event: PointerEvent) => {
      last = { x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(event.pointerId);
    };
    const move = (event: PointerEvent) => {
      if (!last) return;
      const degrees = 64 / Math.max(canvas.clientWidth, canvas.clientHeight);
      const [dx, dy] = [(event.clientX - last.x) * degrees, (event.clientY - last.y) * degrees];
      last = { x: event.clientX, y: event.clientY };
      if (sensed) {
        turned -= dx;
      } else {
        looking.azimuth -= dx / Math.max(0.3, Math.cos(looking.altitude * RAD));
        looking.altitude = Math.max(-89, Math.min(89, looking.altitude + dy));
      }
    };
    const up = () => (last = undefined);
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    return () => {
      cancelAnimationFrame(frame);
      stop?.();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
    };
  }, [city, aim]);

  return (
    <dialog
      ref={dialogRef}
      className="sky-finder"
      aria-label="Aponte para o céu"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <canvas ref={canvasRef} aria-hidden="true" />
      <header>
        <p>{sensing ? "Vire o celular para o céu. Se ficar torto, arraste para o lado." : "Arraste para olhar em volta."}</p>
        <button type="button" className="pill" onClick={onClose}>
          Fechar
        </button>
      </header>
      <footer>
        <p>
          <b>{found ? "Achou!" : TARGETS.find(([id]) => id === target)![1]}</b>
          {text}
        </p>
        {target === "sun" && <p className="sun-warning">Nunca olhe direto para o sol.</p>}
        <div className="kinds">
          {TARGETS.map(([id, name]) => (
            <button key={id} type="button" aria-pressed={id === target} onClick={() => setTarget(id)}>
              {name}
            </button>
          ))}
        </div>
      </footer>
    </dialog>
  );
}

const STATION = new Path2D("M2 6h5v12H2zM17 6h5v12h-5zM2 12h5M17 12h5M7 12h10M10 9h4v6h-4z");

function circle(g: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  g.beginPath();
  g.arc(x, y, radius, 0, Math.PI * 2);
  g.fill();
}

/** O chão cobre a metade de baixo do mundo, inclinado junto com o aparelho. */
function drawGround(g: CanvasRenderingContext2D, view: View, focal: number, reach: number, light: number): void {
  const [nx, ny] = [view.right[2], -view.up[2]];
  const slope = Math.hypot(nx, ny);
  g.fillStyle = mixColor("#0b1f2b", "#2f6d57", light);
  if (slope < 0.01) {
    if (view.look[2] < 0) g.fillRect(-reach, -reach, 2 * reach, 2 * reach);
    return;
  }
  const distance = (-view.look[2] / slope) * focal;
  g.save();
  g.rotate(Math.atan2(ny, nx));
  g.fillRect(-4 * reach, -2 * reach, Math.max(0, Math.min(distance, 4 * reach) + 4 * reach), 4 * reach);
  g.fillStyle = "#ffffff60";
  g.fillRect(distance - 1, -2 * reach, 2, 4 * reach);
  g.restore();
}

/** Para que lado da tela fica a parte acesa da lua: sempre o lado do sol. */
function brightSide(view: View, moon: Direction, sun: Direction): number {
  const [m, s] = [toVector(moon), toVector(sun)];
  const near = toVector(toDirection([m[0] + s[0] * 0.02, m[1] + s[1] * 0.02, m[2] + s[2] * 0.02]));
  const [from, to] = [project(view, m), project(view, near)];
  return Math.atan2(to.y - from.y, to.x - from.x);
}

function drawMoon(g: CanvasRenderingContext2D, [x, y]: readonly [number, number], angle: number, now: number): void {
  g.save();
  g.translate(x, y);
  g.fillStyle = "#fff0c430";
  circle(g, 0, 0, 24);
  g.rotate(angle);
  g.fillStyle = "#fff0c4";
  g.fill(new Path2D(moonPath({ ...moonAt(now), waxing: true }, false, 24)));
  g.restore();
}

function drawArrow(g: CanvasRenderingContext2D, angle: number, distance: number): void {
  g.save();
  g.rotate(angle);
  g.translate(distance, 0);
  g.fillStyle = "#ffd257";
  g.beginPath();
  g.moveTo(20, 0);
  g.lineTo(-8, -15);
  g.lineTo(-2, 0);
  g.lineTo(-8, 15);
  g.fill();
  g.restore();
}
