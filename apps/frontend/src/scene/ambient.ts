import { Ctx, dot, stroke } from "./draw";
import { SkyState } from "./sky";

/** Fundo da página: vaga-lumes à noite, sementes ao vento de dia, gotas ou flocos quando chove ou neva. */

interface Particle {
  x: number;
  y: number;
  size: number;
  phase: number;
}

const particles: Particle[] = Array.from({ length: 46 }, () => ({
  x: Math.random(),
  y: Math.random(),
  size: 0.5 + Math.random(),
  phase: Math.random() * Math.PI * 2
}));

let glow: HTMLCanvasElement | undefined;
function glowSprite(): HTMLCanvasElement {
  if (!glow) {
    glow = document.createElement("canvas");
    glow.width = glow.height = 64;
    const g = glow.getContext("2d")!;
    const light = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    light.addColorStop(0, "rgba(255,214,90,.9)");
    light.addColorStop(0.3, "rgba(255,205,80,.32)");
    light.addColorStop(1, "rgba(255,200,70,0)");
    g.fillStyle = light;
    g.fillRect(0, 0, 64, 64);
  }
  return glow;
}

const wrap = (value: number) => (value > 1.03 ? -0.03 : value < -0.03 ? 1.03 : value);

export function drawAmbient(g: Ctx, width: number, height: number, sky: SkyState, seconds: number, delta: number): void {
  g.clearRect(0, 0, width, height);
  g.lineCap = "round";

  for (const p of particles.slice(0, width > 700 ? 46 : 28)) {
    const x = p.x * width;
    const y = p.y * height;
    if (sky.rain) {
      p.y += delta * 0.55 * p.size;
      g.globalAlpha = 0.22;
      g.strokeStyle = "#dff2ff";
      g.lineWidth = 1.5;
      stroke(g, x, y, x - 3, y + 13 * p.size);
    } else if (sky.snow) {
      p.y += delta * 0.05 * p.size;
      p.x += Math.sin(seconds * 0.7 + p.phase) * delta * 0.012;
      g.globalAlpha = 0.45;
      g.fillStyle = "#fff";
      dot(g, x, y, 2.2 * p.size);
    } else if (sky.night > 0.5) {
      p.x += Math.cos(seconds * 0.3 + p.phase) * delta * 0.018;
      p.y += Math.sin(seconds * 0.4 + p.phase * 2) * delta * 0.014;
      const shine = delta === 0 ? 0.5 : Math.max(0, Math.sin(seconds * 0.9 * p.size + p.phase));
      const size = 32 * p.size;
      g.globalAlpha = shine * 0.6;
      g.drawImage(glowSprite(), x - size / 2, y - size / 2, size, size);
      g.globalAlpha = shine * 0.9;
      g.fillStyle = "#fff3c0";
      dot(g, x, y, 1.6 * p.size);
    } else {
      p.x += delta * 0.022 * p.size;
      p.y += Math.sin(seconds * 0.6 + p.phase) * delta * 0.016 - delta * 0.006;
      const size = 6 * p.size;
      const tilt = Math.sin(seconds * 0.5 + p.phase) * 0.5;
      g.globalAlpha = 0.38;
      g.strokeStyle = "#fff";
      g.lineWidth = 1;
      for (const angle of [-0.8, -0.4, 0, 0.4, 0.8]) {
        stroke(g, x, y, x + Math.sin(angle + tilt) * size, y - Math.cos(angle + tilt) * size);
      }
      stroke(g, x, y, x - Math.sin(tilt) * size, y + Math.cos(tilt) * size);
    }
    p.x = wrap(p.x);
    p.y = wrap(p.y);
  }
  g.globalAlpha = 1;
}
