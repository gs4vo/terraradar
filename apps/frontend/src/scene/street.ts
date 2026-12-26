import { clamp } from "../lib/math";
import { Ctx, dot, stroke } from "./draw";
import { LandscapeId, random } from "./landscapes";
import { drawMe, Me } from "./me";
import { mixColor, SkyState } from "./sky";

/** Carros, ônibus, pessoas e aviões que andam sobre a curva de temperatura. */

interface Agent {
  x: number;
  direction: 1 | -1;
  /** Só aparece quando o movimento da hora passa deste valor. */
  threshold: number;
}

interface Walker extends Agent {
  kind: "walk" | "run" | "kid" | "dog" | "bike";
  shirt: string;
  skin: string;
  legs: string;
  umbrella: string;
  speed: number;
  phase: number;
}

interface Vehicle extends Agent {
  kind: "car" | "bus";
  color: string;
}

export interface StreetFrame {
  width: number;
  height: number;
  /** Altura da rua em cada x da tela. */
  roadY: (x: number) => number;
  landscape: LandscapeId;
  sky: SkyState;
  seconds: number;
  delta: number;
  planes: boolean;
  /** O personagem de quem usa o app, se foi criado. */
  me?: Me;
}

const CAR_COLORS = ["#e8503a", "#f4f4f0", "#3f8fd6", "#ffc63d", "#9aa7b5", "#2fa58a", "#f08a4b"];
const SHIRTS = ["#ff7a59", "#ffd257", "#5cc2e8", "#f4f4f0", "#8fd18a", "#f29bb7", "#b9a2f0"];
const SKINS = ["#f1c7a3", "#c98d63", "#8d5a3b", "#5f3b28"];
const LEGS = ["#2d3561", "#4a3b52", "#3a5a6b"];
const UMBRELLAS = ["#e8503a", "#ffd257", "#5cc2e8", "#f29bb7"];

const BUSES: Partial<Record<LandscapeId, [string, number]>> = {
  curitiba: ["#d8402f", 64],
  rio: ["#f0a030", 40],
  "porto-alegre": ["#2f9e6e", 40],
  salvador: ["#2f9e6e", 40],
  "belo-horizonte": ["#e0a526", 40],
  brasilia: ["#2fa58a", 40]
};
const DEFAULT_BUS: [string, number] = ["#3f8fd6", 40];

type Curve = Array<[number, number]>;
const TRAFFIC: Curve = [[0, 0.12], [4, 0.08], [6, 0.5], [8, 1], [11, 0.75], [16, 0.8], [18, 1], [20, 0.7], [22, 0.4], [24, 0.12]];
const WALKERS: Curve = [[0, 0.1], [4, 0.05], [6, 0.45], [9, 0.8], [12, 0.7], [17, 1], [20, 0.8], [22, 0.4], [24, 0.1]];

function sample(curve: Curve, hour: number): number {
  for (let index = 1; index < curve.length; index += 1) {
    const [h1, v1] = curve[index]!;
    if (hour <= h1) {
      const [h0, v0] = curve[index - 1]!;
      return v0 + ((v1 - v0) * (hour - h0)) / (h1 - h0);
    }
  }
  return curve.at(-1)![1];
}

export class Street {
  private readonly walkers: Walker[];
  private readonly vehicles: Vehicle[];
  /** O personagem e o carro de quem usa o app aparecem a qualquer hora. */
  private readonly me: Agent = { x: 0.42, direction: 1, threshold: -1 };
  private readonly myCar: Agent = { x: 0.1, direction: 1, threshold: -1 };
  private readonly shades = new Map<string, string>();

  constructor(width: number) {
    const next = random(321);
    const pick = (list: string[]) => list[Math.floor(next() * list.length)]!;
    const crowd = clamp(Math.round(width / 26), 14, 36);
    const perLane = clamp(Math.round(width / 150), 3, 9);

    this.walkers = Array.from({ length: crowd }, (_, i): Walker => ({
      kind: i % 7 === 3 ? "bike" : i % 5 === 1 ? "dog" : i % 6 === 2 ? "run" : i % 4 === 3 ? "kid" : "walk",
      x: (i + next() * 0.7) / crowd,
      direction: next() > 0.5 ? 1 : -1,
      threshold: ((i * 7) % crowd) / crowd,
      shirt: pick(SHIRTS),
      skin: pick(SKINS),
      legs: pick(LEGS),
      umbrella: pick(UMBRELLAS),
      speed: 9 + next() * 6,
      phase: next() * 6
    }));
    this.vehicles = ([1, -1] as const).flatMap((direction) =>
      Array.from({ length: perLane }, (_, i): Vehicle => ({
        kind: direction === 1 && i === 0 ? "bus" : "car",
        x: (i + next() * 0.35) / perLane,
        direction,
        threshold: (i / perLane) * 0.8,
        color: pick(CAR_COLORS)
      }))
    );
  }

  draw(g: Ctx, frame: StreetFrame): void {
    const { width, sky, seconds, delta, landscape } = frame;
    const night = sky.night;
    const traffic = sample(TRAFFIC, sky.hour);
    const crowd = sample(WALKERS, sky.hour) * (sky.rain ? 0.55 : 1);
    const span = width + 90;

    if (frame.planes) this.plane(g, frame);
    const flies = landscape === "sao-paulo" || landscape === "metropole";
    if (flies && !sky.rain && sky.hour > 6 && sky.hour < 22) this.helicopter(g, frame);
    if (landscape === "sao-paulo") this.bridge(g, frame, traffic);

    const place = (agent: Agent, offset: number, density: number, paint: () => void) => {
      const alpha = clamp((density - agent.threshold) * 25);
      if (alpha <= 0) return;
      const x = agent.x * span - 45;
      g.save();
      g.globalAlpha = alpha;
      g.translate(x, frame.roadY(x) + offset);
      g.rotate(Math.atan2(frame.roadY(x + 5) - frame.roadY(x - 5), 10));
      paint();
      g.restore();
    };
    const advance = (agent: Agent, speed: number) => {
      agent.x = (((agent.x + (delta * speed * agent.direction) / span) % 1) + 1) % 1;
    };

    for (const lane of [-1, 1]) {
      for (const vehicle of this.vehicles) {
        if (vehicle.direction !== lane) continue;
        advance(vehicle, lane === 1 ? 40 : 47);
        place(vehicle, lane === 1 ? 8 : 3, traffic, () => this.vehicle(g, vehicle, night, landscape));
      }
    }
    const { me } = frame;
    if (me) {
      advance(this.myCar, 44);
      place(this.myCar, 8, traffic, () => this.vehicle(g, { ...this.myCar, kind: "car", color: me.car }, night, landscape));
    }
    for (const walker of this.walkers) {
      advance(walker, walker.speed * (walker.kind === "bike" ? 3.2 : walker.kind === "run" ? 2.4 : 1));
      if (walker.kind === "bike" && (sky.rain || sky.snow)) continue;
      place(walker, 14, crowd, () =>
        walker.kind === "bike" ? this.bike(g, walker, seconds, night) : this.person(g, walker, seconds, night, sky.rain)
      );
    }
    if (me) {
      advance(this.me, 10);
      place(this.me, 17, crowd, () => {
        g.scale(1.45, 1.45);
        drawMe(g, me, { seconds, direction: 1, wet: sky.rain, shade: (color) => this.shade(color, night) });
        g.fillStyle = "#ffd257";
        const top = (sky.rain ? -34 : -24) + Math.sin(seconds * 3);
        g.beginPath();
        g.moveTo(-3, top - 4);
        g.lineTo(3, top - 4);
        g.lineTo(0, top);
        g.fill();
      });
    }
  }

  /** Escurece as cores à noite; guarda o resultado porque isto roda a cada quadro. */
  private shade(color: string, night: number): string {
    const level = Math.round(night * 5);
    const key = `${color}${level}`;
    let value = this.shades.get(key);
    if (!value) {
      value = mixColor(color, "#1f2356", level * 0.085);
      this.shades.set(key, value);
    }
    return value;
  }

  private person(g: Ctx, walker: Walker, seconds: number, night: number, wet: boolean): void {
    const running = walker.kind === "run";
    const scale = walker.kind === "kid" ? 0.72 : 1;
    const swing = Math.sin(seconds * (running ? 11 : 6.5) + walker.phase) * (running ? 4 : 2.8);
    const legs = this.shade(walker.legs, night);
    const skin = this.shade(walker.skin, night);
    const lean = running ? 1.5 : 0;
    g.scale(walker.direction * scale, scale);

    g.lineWidth = 2.2;
    g.strokeStyle = legs;
    stroke(g, 0, -7, swing, 0);
    stroke(g, 0, -7, -swing, 0);
    g.lineWidth = 4;
    g.strokeStyle = this.shade(walker.shirt, night);
    stroke(g, 0, -8, lean, -12);
    g.lineWidth = 1.6;
    g.strokeStyle = skin;
    if (wet) {
      stroke(g, 0, -12, 3, -10, 3.5, -15);
    } else {
      stroke(g, 0, -12, -swing * 0.8, -8);
      stroke(g, 0, -12, swing * 0.8, -8);
    }
    g.fillStyle = skin;
    dot(g, lean, -16.5, 2.5);
    g.fillStyle = legs;
    g.beginPath();
    g.arc(lean, -17, 2.6, Math.PI, 0);
    g.fill();

    if (wet) {
      g.strokeStyle = "#fff";
      g.lineWidth = 1;
      stroke(g, 3.5, -13, 3.5, -23);
      g.fillStyle = this.shade(walker.umbrella, night);
      g.beginPath();
      g.arc(2.5, -20, 9, Math.PI, 0);
      g.fill();
    }
    if (walker.kind === "dog") {
      const step = Math.sin(seconds * 9 + walker.phase) * 1.5;
      const fur = this.shade("#c98d63", night);
      g.strokeStyle = "#ffffff99";
      g.lineWidth = 0.7;
      stroke(g, 2, -9, 12, -5);
      g.strokeStyle = fur;
      g.lineWidth = 3;
      stroke(g, 9, -4, 14, -4);
      g.lineWidth = 1.3;
      stroke(g, 9.5, -3, 9.5 + step, 0);
      stroke(g, 13.5, -3, 13.5 - step, 0);
      stroke(g, 8.5, -5, 6.5, -7.5);
      g.fillStyle = fur;
      dot(g, 15.5, -6, 2);
    }
  }

  private bike(g: Ctx, rider: Walker, seconds: number, night: number): void {
    const turn = seconds * 6 + rider.phase;
    g.scale(rider.direction, 1);
    g.strokeStyle = "#ffffffcc";
    g.lineWidth = 1.2;
    for (const x of [-6, 6]) {
      g.beginPath();
      g.arc(x, -4, 4, 0, Math.PI * 2);
      g.stroke();
    }
    g.strokeStyle = this.shade("#e8503a", night);
    g.lineWidth = 1.5;
    stroke(g, -6, -4, -2, -9, 4, -9, 6, -4);
    stroke(g, -2, -9, 0, -4, 4, -9);
    g.strokeStyle = this.shade(rider.legs, night);
    g.lineWidth = 2;
    stroke(g, -2, -10, 2, -7 + Math.sin(turn), Math.cos(turn) * 2, -3 + Math.sin(turn) * 2);
    g.strokeStyle = this.shade(rider.shirt, night);
    g.lineWidth = 3.5;
    stroke(g, -2, -11, 1.5, -16);
    g.strokeStyle = this.shade(rider.skin, night);
    g.lineWidth = 1.4;
    stroke(g, 1.5, -15, 5, -10.5);
    g.fillStyle = this.shade(rider.skin, night);
    dot(g, 3, -19, 2.4);
    g.fillStyle = this.shade("#ffd257", night);
    g.beginPath();
    g.arc(3, -19.5, 2.8, Math.PI, 0);
    g.fill();
  }

  private vehicle(g: Ctx, vehicle: Vehicle, night: number, landscape: LandscapeId): void {
    const glass = night > 0.5 ? "#ffe6a0" : "#bfe6f5";
    g.scale(vehicle.direction, 1);

    if (vehicle.kind === "bus") {
      const [color, length] = BUSES[landscape] ?? DEFAULT_BUS;
      const half = length / 2;
      const articulated = length > 50;
      headlight(g, half, -5, night);
      g.fillStyle = this.shade(color, night);
      g.beginPath();
      g.roundRect(-half, -18, length, 15, 3);
      g.fill();
      g.fillStyle = glass;
      for (let x = -half + 3; x < half - 8; x += 8) {
        if (!articulated || Math.abs(x + 3) > 3) g.fillRect(x, -15, 6, 5);
      }
      g.fillRect(half - 6, -15, 5, 6);
      if (articulated) {
        g.fillStyle = "#00000055";
        g.fillRect(-1.5, -18, 3, 15);
      }
      for (const x of articulated ? [-half + 8, -6, 7, half - 8] : [-half + 8, half - 8]) wheel(g, x);
      g.fillStyle = "#ff5a4a";
      g.fillRect(-half, -8, 1.5, 3);
      return;
    }

    headlight(g, 13, -6, night);
    g.fillStyle = this.shade(vehicle.color, night);
    g.beginPath();
    g.moveTo(-8, -9);
    g.quadraticCurveTo(-6, -15, -2, -15);
    g.lineTo(3, -15);
    g.quadraticCurveTo(6, -15, 8, -9.5);
    g.fill();
    g.beginPath();
    g.roundRect(-13, -10, 26, 7.5, 3);
    g.fill();
    g.fillStyle = glass;
    for (const pane of [
      [-6, -9.5, -4, -13.5, -0.6, -13.5, -0.6, -9.5],
      [0.6, -9.5, 0.6, -13.5, 3.5, -13.5, 6, -9.5]
    ]) {
      g.beginPath();
      for (let i = 0; i < pane.length; i += 2) g.lineTo(pane[i]!, pane[i + 1]!);
      g.fill();
    }
    wheel(g, -7.5);
    wheel(g, 7.5);
    g.fillStyle = "#ff5a4a";
    g.fillRect(-13, -8, 1.5, 2.5);
    g.fillStyle = "#fff3c0";
    g.fillRect(11.5, -8, 1.5, 2.5);
  }

  private bridge(g: Ctx, frame: StreetFrame, traffic: number): void {
    const { scale, left, base } = landscapeBox(frame.width, frame.height);
    for (let i = 0; i < 7; i += 1) {
      if (i / 7 > traffic) continue;
      const direction = i % 2 ? 1 : -1;
      const along = (((i / 7 + frame.seconds * 0.035 * direction) % 1) + 1) % 1;
      const x = left + scale * (194 + along * 182);
      const y = base - 16 * scale;
      g.fillStyle = this.shade(CAR_COLORS[i]!, frame.sky.night);
      g.fillRect(x - 3 * scale, y - 3 * scale, 6 * scale, 2.6 * scale);
      g.fillStyle = frame.sky.night > 0.3 ? "#ffe9a8" : "#ffffff";
      g.fillRect(x + (direction > 0 ? 2.4 : -3.4) * scale, y - 2.2 * scale, 1.2 * scale, 1.2 * scale);
    }
  }

  private plane(g: Ctx, { width, height, seconds, sky }: StreetFrame): void {
    const cycle = 30;
    const flight = ((seconds + 24) % cycle) / 22;
    if (flight > 1) return;
    const direction = Math.floor((seconds + 24) / cycle) % 2 ? -1 : 1;
    const travelled = -60 + flight * (width + 120);
    const body = (color: string) => this.shade(color, sky.night * 0.6);

    g.save();
    g.translate(direction > 0 ? travelled : width - travelled, Math.min(Math.max(342, height * 0.52), height - 225) - flight * 12);
    g.scale(direction, 1);
    g.rotate(-0.05);
    if (sky.night < 0.5) {
      const trail = g.createLinearGradient(-110, 0, -18, 0);
      trail.addColorStop(0, "rgba(255,255,255,0)");
      trail.addColorStop(1, "rgba(255,255,255,.55)");
      g.fillStyle = trail;
      g.fillRect(-110, -1.5, 92, 3);
    }
    g.fillStyle = body("#ffffff");
    g.fill(FUSELAGE);
    g.fillStyle = body("#2868c7");
    g.fill(TAIL);
    g.fillStyle = body("#c3d0dc");
    g.fill(WING);
    g.fillStyle = sky.night > 0.4 ? "#ffe6a0" : "#5f93b8";
    for (let x = -9; x < 14; x += 4) g.fillRect(x, -1.8, 1.8, 1.8);
    if (sky.night > 0.2 && seconds % 1.2 < 0.18) {
      g.fillStyle = "#ff5a4a";
      dot(g, -7, 10, 2.2);
      g.globalAlpha = 0.3;
      dot(g, -7, 10, 6);
    }
    g.restore();
  }

  private helicopter(g: Ctx, { width, height, seconds, sky }: StreetFrame): void {
    const flight = ((seconds + 6) % 41) / 26;
    if (flight > 1) return;
    g.save();
    g.translate(width + 40 - flight * (width + 80), height - 262 + Math.sin(seconds * 1.4) * 4);
    g.scale(-1, 1);
    g.rotate(0.07);
    g.fillStyle = this.shade("#e8503a", sky.night);
    g.beginPath();
    g.ellipse(0, 0, 9, 5.5, 0, 0, Math.PI * 2);
    g.fill();
    g.fillRect(-23, -2, 17, 2.5);
    g.fillRect(-24, -6, 2.5, 7);
    g.fillStyle = sky.night > 0.5 ? "#ffe6a0" : "#bfe6f5";
    g.beginPath();
    g.ellipse(4, -1, 4.5, 3, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#ffffffb0";
    g.lineWidth = 1.3;
    const blade = 15 * Math.abs(Math.cos(seconds * 17)) + 3;
    stroke(g, 0, -5, 0, -8);
    stroke(g, -blade, -8, blade, -8);
    stroke(g, -6, 8, 7, 8);
    stroke(g, -3, 5, -3, 8);
    stroke(g, 3, 5, 3, 8);
    g.restore();
  }
}

/** Onde o desenho de 400 unidades fica na tela. A paisagem em SVG usa a mesma conta. */
export function landscapeBox(width: number, height: number) {
  const scale = Math.min(width / 400, 1.55);
  return { scale, left: width - 400 * scale - (width > 700 ? width * 0.04 : 0), base: height - 150 };
}

const FUSELAGE = new Path2D("M-19-2L-24-11H-19L-12-3.5H12Q20-3 21 0Q18 3 10 3H-12Q-18 2-19-2z");
const TAIL = new Path2D("M-19.5-3L-24-11H-19L-13-3.5z");
const WING = new Path2D("M4 0L-9 10H-4L9 0z");

function wheel(g: Ctx, x: number): void {
  g.fillStyle = "#15182f";
  dot(g, x, -2.5, 3);
  g.fillStyle = "#b8c0cc";
  dot(g, x, -2.5, 1.2);
}

function headlight(g: Ctx, x: number, y: number, night: number): void {
  if (night < 0.15) return;
  const beam = g.createLinearGradient(x, 0, x + 34, 0);
  beam.addColorStop(0, `rgba(255,236,170,${0.55 * night})`);
  beam.addColorStop(1, "rgba(255,236,170,0)");
  g.fillStyle = beam;
  g.beginPath();
  g.moveTo(x, y - 1);
  g.lineTo(x + 34, y - 6);
  g.lineTo(x + 34, y + 5);
  g.lineTo(x, y + 1);
  g.fill();
}
