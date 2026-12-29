import { useEffect, useRef } from "react";
import { Bolt } from "../../lib/lightning";
import { prefersReducedMotion } from "../../lib/math";
import { kmBetween } from "../../lib/nearby";
import { bearing, Place } from "../../lib/sphere";

const SIZE = 124;
const REACH_KM = 1000;
const FRAME_MS = 40;
const FRESH = 5 * 60_000;
const RAD = Math.PI / 180;

/** Um pequeno radar em volta da cidade, com os raios a até 1.000 km. O norte fica em cima. */
export function Scope({ bolts, now, city }: { bolts: Bolt[]; now: number; city: Place & { name: string } }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const context = canvas.getContext("2d")!;
    const middle = SIZE / 2;
    [canvas.width, canvas.height] = [SIZE * 2, SIZE * 2];
    context.scale(2, 2);
    context.translate(middle, middle);
    const dots = bolts.flatMap((bolt) => {
      // Um grau tem 111 km: o que está longe sai antes da conta cara.
      if (Math.abs(bolt.latitude - city.latitude) > REACH_KM / 111) return [];
      const km = kmBetween(city, bolt);
      if (km > REACH_KM * 0.96) return [];
      const direction = bearing(city, bolt) * RAD;
      const away = (km / REACH_KM) * middle;
      return [{ x: Math.sin(direction) * away, y: -Math.cos(direction) * away, fresh: now - bolt.time < FRESH }];
    });
    const circle = (radius: number) => {
      context.beginPath();
      context.arc(0, 0, radius, 0, 2 * Math.PI);
    };
    const draw = (time: number) => {
      context.clearRect(-middle, -middle, SIZE, SIZE);
      context.fillStyle = "#1a1408";
      circle(middle - 1);
      context.fill();
      if (time) {
        const sweep = context.createConicGradient(time / 900, 0, 0);
        [[0, "#ffb52e00"], [0.75, "#ffb52e00"], [1, "#ffb52e55"]].forEach(([at, color]) => sweep.addColorStop(at as number, color as string));
        context.fillStyle = sweep;
        context.fill();
      }
      context.strokeStyle = "#ffb52e55";
      context.lineWidth = 1;
      [0.33, 0.66, 0.985].forEach((ring) => {
        circle(middle * ring);
        context.stroke();
      });
      for (const { x, y, fresh } of dots) {
        context.fillStyle = fresh ? "#ffe07a" : "#e0582e";
        context.beginPath();
        context.arc(x, y, 2, 0, 2 * Math.PI);
        context.fill();
      }
      context.fillStyle = "#fff";
      circle(3);
      context.fill();
    };
    if (prefersReducedMotion() || !("createConicGradient" in context)) return draw(0);
    let last = 0;
    let frame = requestAnimationFrame(function tick(time) {
      frame = requestAnimationFrame(tick);
      if (time - last < FRAME_MS || !canvas.offsetParent) return;
      last = time;
      draw(time);
    });
    return () => cancelAnimationFrame(frame);
  }, [bolts, now, city.latitude, city.longitude]); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} className="scope" role="img" aria-label={`Raios a até 1.000 km de ${city.name}`} />;
}
