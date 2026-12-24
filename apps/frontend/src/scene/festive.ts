import { clamp } from "../lib/math";
import { Ctx, dot, stroke } from "./draw";
import { Occasion } from "./occasions";

const BULBS = ["#ff5a4a", "#ffd257", "#5fe08f", "#5cc2ff", "#ff8fc7"];
const FLAGS = ["#ff5a4a", "#ffd257", "#3fb27f", "#3f8fd6", "#f29bb7"];
const POLE_GAP = 78;
const POLE_HEIGHT = 40;
const STRING_STEPS = 6;

interface FestiveFrame {
  width: number;
  height: number;
  roadY: (x: number) => number;
  night: number;
  seconds: number;
  /** Com chuva não há fogueira. */
  wet: boolean;
}

/** Enfeites de datas especiais. Fica atrás dos carros e das pessoas. */
export function drawFestive(g: Ctx, occasion: Occasion, frame: FestiveFrame): void {
  if (occasion.fireworks > 0) fireworks(g, occasion.fireworks, frame);
  if (occasion.christmasLights) garland(g, frame, bulb);
  if (occasion.juneParty) {
    garland(g, frame, flag);
    if (!frame.wet) bonfire(g, frame);
  }
  if (occasion.santa) santa(g, frame);
}

type Ornament = (g: Ctx, x: number, y: number, index: number, frame: FestiveFrame) => void;

/** Postes com um fio pendurado entre eles, acompanhando a subida da rua. */
function garland(g: Ctx, frame: FestiveFrame, ornament: Ornament): void {
  const { width, roadY } = frame;
  let index = 0;
  for (let x = -POLE_GAP / 2; x < width; x += POLE_GAP) {
    const next = x + POLE_GAP;
    const top = roadY(x) - POLE_HEIGHT;
    const nextTop = roadY(next) - POLE_HEIGHT;
    g.strokeStyle = "#1a1c3acc";
    g.lineWidth = 2;
    stroke(g, x, top + POLE_HEIGHT, x, top);
    g.lineWidth = 1;
    const points = Array.from({ length: STRING_STEPS + 1 }, (_, i): [number, number] => {
      const along = i / STRING_STEPS;
      return [x + POLE_GAP * along, top + (nextTop - top) * along + Math.sin(Math.PI * along) * 9];
    });
    stroke(g, ...points.flat());
    for (const [px, py] of points.slice(1)) ornament(g, px, py, index++, frame);
  }
}

const bulb: Ornament = (g, x, y, index, { night, seconds }) => {
  const color = BULBS[index % BULBS.length]!;
  const shine = 0.65 + 0.35 * Math.sin(seconds * 2.2 + index * 2.1);
  g.fillStyle = color;
  if (night > 0.1) {
    g.globalAlpha = night * shine * 0.35;
    dot(g, x, y + 3, 6.5);
  }
  g.globalAlpha = 0.7 + 0.3 * shine * night;
  dot(g, x, y + 3, 2.4);
  g.globalAlpha = 1;
};

const flag: Ornament = (g, x, y, index, { seconds }) => {
  const sway = Math.sin(seconds * 1.8 + index) * 1.2;
  g.fillStyle = FLAGS[index % FLAGS.length]!;
  g.beginPath();
  g.moveTo(x - 4, y);
  g.lineTo(x + 4, y);
  g.lineTo(x + 4 + sway, y + 11);
  g.lineTo(x + sway, y + 7.5);
  g.lineTo(x - 4 + sway, y + 11);
  g.fill();
};

function bonfire(g: Ctx, { width, roadY, seconds, night }: FestiveFrame): void {
  const x = width * 0.9;
  const y = roadY(x);
  if (night > 0.1) {
    const glow = g.createRadialGradient(x, y - 10, 0, x, y - 10, 46);
    glow.addColorStop(0, `rgba(255,170,60,${0.5 * night})`);
    glow.addColorStop(1, "rgba(255,150,50,0)");
    g.fillStyle = glow;
    g.fillRect(x - 46, y - 56, 92, 92);
  }
  for (const [size, color] of [[1, "#ff7a2f"], [0.6, "#ffd257"]] as const) {
    const height = (24 + Math.sin(seconds * 9) * 3) * size;
    const lean = Math.sin(seconds * 5) * 2.5;
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(x - 8 * size, y - 3);
    g.quadraticCurveTo(x - 9 * size, y - height * 0.5, x + lean, y - height);
    g.quadraticCurveTo(x + 9 * size, y - height * 0.5, x + 8 * size, y - 3);
    g.fill();
  }
  g.strokeStyle = "#6b4028";
  g.lineWidth = 4;
  stroke(g, x - 11, y - 1, x + 11, y - 5);
  stroke(g, x + 11, y - 1, x - 11, y - 5);
}

/** Sorteio que depende só do número: cada explosão é a mesma em todos os quadros. */
const chance = (seed: number) => {
  const value = Math.sin(seed * 127.1) * 43758.5453;
  return value - Math.floor(value);
};

const LAUNCHERS = 7;
const SPARKS = 26;

function fireworks(g: Ctx, intensity: number, { width, height, seconds }: FestiveFrame): void {
  // No celular, o lado esquerdo do céu é do texto.
  const left = width > 700 ? 0.36 : 0.68;
  const size = width > 700 ? 1.5 : 1;
  for (let launcher = 0; launcher < Math.ceil(LAUNCHERS * intensity); launcher += 1) {
    const duration = 2.4 + launcher * 0.23;
    const clock = seconds / duration + launcher * 0.37;
    const seed = Math.floor(clock) * 13 + launcher * 101;
    const age = clock % 1;
    const x = width * (left + (0.96 - left) * chance(seed));
    const y = height * (0.16 + 0.3 * chance(seed + 1));
    const color = BULBS[Math.floor(chance(seed + 2) * BULBS.length)]!;

    if (age < 0.3) {
      const rise = age / 0.3;
      const from = height * 0.68;
      const head = from + (y - from) * (1 - (1 - rise) ** 2);
      g.strokeStyle = "#ffe9b0";
      g.globalAlpha = 0.8;
      g.lineWidth = 1.6;
      stroke(g, x, head + 12, x, head);
      continue;
    }
    const burst = (age - 0.3) / 0.7;
    const radius = (44 + 26 * chance(seed + 3)) * size * (1 - (1 - burst) ** 3);
    g.strokeStyle = g.fillStyle = color;
    g.lineWidth = 2.2;
    for (let spark = 0; spark < SPARKS; spark += 1) {
      const angle = (spark / SPARKS) * Math.PI * 2;
      const reach = radius * (spark % 2 ? 1 : 0.62);
      const px = x + Math.cos(angle) * reach;
      const py = y + Math.sin(angle) * reach + burst * burst * 26;
      g.globalAlpha = clamp((1 - burst) * 1.4);
      stroke(g, px - Math.cos(angle) * 12 * (1 - burst), py - Math.sin(angle) * 12 * (1 - burst), px, py);
      dot(g, px, py, 1.9);
    }
  }
  g.globalAlpha = 1;
}

export const santaHeight = (height: number) => Math.max(350, height * 0.55);

function santa(g: Ctx, { width, height, seconds }: FestiveFrame): void {
  const span = width + 260;
  const x = ((seconds * 34) % span) - 60;
  g.save();
  g.translate(x, santaHeight(height) + Math.sin(seconds * 1.1) * 7);
  g.rotate(-0.06 + Math.sin(seconds * 1.1) * 0.03);
  g.strokeStyle = "#ffe9b0";
  g.lineWidth = 0.9;
  stroke(g, 10, -4, 92, -8);
  for (let deer = 0; deer < 3; deer += 1) reindeer(g, 36 + deer * 27, Math.sin(seconds * 8 + deer) * 3, deer === 2);

  // Trenó, saco e Papai Noel
  g.strokeStyle = "#ffd257";
  g.lineWidth = 1.8;
  stroke(g, -20, 7, 14, 7, 19, 2);
  g.fillStyle = "#a3142c";
  g.beginPath();
  g.moveTo(-20, -9);
  g.quadraticCurveTo(-16, 0, -6, -2);
  g.lineTo(12, -2);
  g.quadraticCurveTo(12, 5, 4, 5);
  g.lineTo(-13, 5);
  g.quadraticCurveTo(-20, 3, -20, -9);
  g.fill();
  g.fillStyle = "#8a5a3b";
  dot(g, -11, -8, 7);
  g.fillStyle = "#e8503a";
  g.beginPath();
  g.roundRect(-3, -13, 10, 12, 4);
  g.fill();
  g.fillStyle = "#f1c7a3";
  dot(g, 3, -16, 3.4);
  g.fillStyle = "#ffffff";
  dot(g, 4, -13.6, 2.8);
  g.fillStyle = "#e8503a";
  g.beginPath();
  g.moveTo(-0.5, -18);
  g.lineTo(6.5, -18);
  g.lineTo(-4, -25);
  g.fill();
  g.fillStyle = "#ffffff";
  dot(g, -4, -25, 1.7);
  g.fillRect(-1, -19, 8, 2);
  g.restore();
}

function reindeer(g: Ctx, x: number, step: number, leader: boolean): void {
  g.strokeStyle = g.fillStyle = "#c98d63";
  g.lineWidth = 1.6;
  stroke(g, x - 5, -4, x - 7 - step, 4);
  stroke(g, x + 5, -4, x + 8 + step, 3);
  g.beginPath();
  g.ellipse(x, -6, 8, 3.6, -0.08, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 3;
  stroke(g, x + 6, -8, x + 10, -13);
  dot(g, x + 12, -14, 2.4);
  g.strokeStyle = "#f0d9b5";
  g.lineWidth = 1;
  stroke(g, x + 10, -16, x + 8, -22, x + 5, -23);
  stroke(g, x + 9, -19, x + 12, -22);
  if (leader) {
    g.fillStyle = "#ff3b30";
    dot(g, x + 14.6, -13.6, 1.7);
  }
}
