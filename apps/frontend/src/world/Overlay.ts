import type { Map as MapLibreMap } from "maplibre-gl";
import { prefersReducedMotion } from "../lib/math";
import { Place } from "../lib/sphere";
import { windAt, windColor, WindField } from "../lib/wind";
import { Projector, Spot } from "./projector";

/** Um ponto que chama atenção: anéis que se abrem em volta dele e, nos ciclones, o desenho girando. */
export interface Pulse extends Place {
  color: string;
  /** Tamanho do ponto na tela, em pixels. */
  size: number;
  /** Até onde o anel cresce além do ponto. */
  reach: number;
  spinning?: HTMLImageElement;
}

interface Grain extends Place {
  path: Spot[];
  life: number;
}

const RAD = Math.PI / 180;
const PULSE_FRAME = 40;
/** Quantos pontos na tela por quadro anda um vento de 1 km/h. */
const PACE = 0.041;
const TRAIL = 15;
const FEWEST_GRAINS = 220;
const mostGrains = (width: number, height: number) => Math.round(Math.max(420, Math.min(1500, (width * height) / 380)));

/** O que se mexe sozinho por cima do mapa. Desenhar aqui não obriga o mapa inteiro a se redesenhar. */
export class Overlay {
  private readonly canvas = document.createElement("canvas");
  private readonly context = this.canvas.getContext("2d")!;
  private readonly still = prefersReducedMotion();
  private pulses: Pulse[] = [];
  private spot?: Place;
  private wind?: WindField;
  private grains: Grain[] = [];
  private most = 0;
  private frame = 0;
  private last = 0;
  private slow = 0;

  constructor(
    private readonly map: MapLibreMap,
    private readonly projector: Projector
  ) {
    this.canvas.className = "world-overlay";
    map.getCanvasContainer().append(this.canvas);
    map.on("render", this.follow);
    map.on("resize", this.resize);
    this.resize();
    if (!this.still) this.frame = requestAnimationFrame(this.tick);
  }

  remove(): void {
    cancelAnimationFrame(this.frame);
    this.map.off("render", this.follow);
    this.map.off("resize", this.resize);
    this.canvas.remove();
  }

  setPulses(pulses: Pulse[]): void {
    this.pulses = pulses;
    this.draw(performance.now());
  }

  /** O lugar da pessoa, nos modos em que tudo é contado a partir dele. */
  setSpot(spot?: Place): void {
    this.spot = spot;
    this.draw(performance.now());
  }

  setWind(field?: WindField): void {
    this.wind = field;
    this.sow();
    this.draw(performance.now());
  }

  /** Copia o desenho para a foto do mapa. */
  copyTo(context: CanvasRenderingContext2D, left: number, top: number, width: number, height: number): void {
    const scale = this.canvas.width / Math.max(1, this.projector.width);
    context.drawImage(this.canvas, left * scale, top * scale, width * scale, height * scale, 0, 0, context.canvas.width, context.canvas.height);
  }

  private readonly resize = () => {
    const { clientWidth, clientHeight } = this.map.getContainer();
    if (clientWidth === 0) return;
    const scale = Math.min(devicePixelRatio, 2);
    this.canvas.width = clientWidth * scale;
    this.canvas.height = clientHeight * scale;
    this.context.setTransform(scale, 0, 0, scale, 0, 0);
    this.most = mostGrains(clientWidth, clientHeight);
    this.sow();
  };

  /** Com o mapa se mexendo, desenha junto com ele: um quadro de atraso já faria tudo escorregar. */
  private readonly follow = () => this.draw(performance.now());

  private readonly tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick);
    const passed = now - this.last;
    if (passed < (this.wind ? 12 : PULSE_FRAME) || !this.map.getContainer().offsetParent) return;
    if (!this.wind && !this.spot && this.pulses.length === 0) return;
    if (this.wind) this.thin(passed);
    this.draw(now, true);
  };

  /** Depois de vários quadros atrasados seguidos, tira um terço dos riscos. */
  private thin(passed: number): void {
    this.slow = passed > 45 && passed < 1000 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    if (this.slow < 12 || this.most <= FEWEST_GRAINS) return;
    this.slow = 0;
    this.most = Math.max(FEWEST_GRAINS, Math.round(this.most * 0.66));
    this.grains.length = Math.min(this.grains.length, this.most);
  }

  private draw(now: number, moving = false): void {
    const { context, projector } = this;
    if (projector.width === 0) return;
    this.last = now;
    context.clearRect(0, 0, projector.width, projector.height);
    if (this.wind) this.drawWind(this.wind, moving);
    for (const [index, pulse] of this.pulses.entries()) this.drawPulse(pulse, now, (index * 0.618) % 1);
    if (this.spot) this.drawSpot(this.spot, now);
    context.globalAlpha = 1;
  }

  private onScreen(place: Place): [x: number, y: number, facing: number] | undefined {
    const [x, y, facing] = this.projector.project(this.projector.locate(place));
    return facing < 0.04 || x < -60 || y < -60 || x > this.projector.width + 60 || y > this.projector.height + 60 ? undefined : [x, y, facing];
  }

  private ring(x: number, y: number, radius: number, color: string, opacity: number, width = 1.5): void {
    const { context } = this;
    context.globalAlpha = opacity;
    context.beginPath();
    context.arc(x, y, radius, 0, 2 * Math.PI);
    context.strokeStyle = color;
    context.lineWidth = width;
    context.stroke();
  }

  private drawPulse({ color, size, reach, spinning, ...place }: Pulse, now: number, seed: number): void {
    const at = this.onScreen(place);
    if (!at) return;
    const [x, y, facing] = at;
    const visible = Math.min(1, facing * 4);
    const beat = this.still ? 0.3 : (now / 2500 + seed) % 1;
    this.ring(x, y, size + beat * reach, color, visible * (1 - beat) * 0.8);
    if (!spinning?.complete || this.still) return;
    const { context } = this;
    context.globalAlpha = visible;
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, size * 0.78, 0, 2 * Math.PI);
    context.fill();
    context.save();
    context.translate(x, y);
    // Os ciclones giram ao contrário em cada metade do planeta.
    context.rotate(((place.latitude < 0 ? 1 : -1) * now) / 1100);
    context.drawImage(spinning, -size * 0.64, -size * 0.64, size * 1.28, size * 1.28);
    context.restore();
  }

  private drawSpot(place: Place, now: number): void {
    const at = this.onScreen(place);
    if (!at) return;
    const [x, y] = at;
    const beat = this.still ? 0.4 : (now / 2200) % 1;
    this.ring(x, y, 5 + beat * 20, "#fff", 1 - beat);
    const { context } = this;
    context.globalAlpha = 1;
    context.beginPath();
    context.arc(x, y, 5, 0, 2 * Math.PI);
    context.fillStyle = "#fff";
    context.fill();
    this.ring(x, y, 5, "#0b1119", 1, 2);
  }

  private drawWind(field: WindField, moving: boolean): void {
    const { context, projector } = this;
    const radius = (512 * 2 ** this.map.getZoom()) / (2 * Math.PI) / Math.max(0.1, Math.cos(this.map.getCenter().lat * RAD));
    const degrees = PACE / (radius * RAD);
    context.lineCap = "round";
    if (this.still) moving = this.grains.some(({ path }) => path.length < TRAIL);
    for (let step = this.still && moving ? TRAIL : 1; step > 0; step--) {
      if (!moving) break;
      for (const grain of this.grains) this.blow(grain, field, degrees);
    }
    while (this.grains.length < this.most && moving) this.grains.push(this.born());
    for (const { path, life, ...place } of this.grains) {
      const [x, y, facing] = projector.project(path.at(-1)!);
      if (facing < 0.05 || x < -30 || y < -30 || x > projector.width + 30 || y > projector.height + 30) continue;
      const [east, north] = windAt(field, place);
      const speed = Math.hypot(east, north);
      context.strokeStyle = windColor(speed);
      context.lineWidth = speed > 50 ? 1.9 : 1.25;
      context.globalAlpha = Math.min(1, Math.max(0, life / 14)) * Math.min(1, facing * 2.4) * (0.6 + Math.min(0.4, speed / 80));
      context.beginPath();
      path.forEach((spot, i) => {
        const [px, py] = projector.project(spot);
        if (i === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      });
      context.stroke();
    }
  }

  private blow(grain: Grain, field: WindField, degrees: number): void {
    grain.life -= 1;
    const [x, y, facing] = this.projector.project(grain.path.at(-1)!);
    const lost = facing === 0 || x < -80 || y < -80 || x > this.projector.width + 80 || y > this.projector.height + 80;
    if (lost || Math.abs(grain.latitude) > 85 || (grain.life < 0 && !this.still)) {
      Object.assign(grain, this.born());
      return;
    }
    const [east, north] = windAt(field, grain);
    grain.latitude += north * degrees;
    grain.longitude += (east * degrees) / Math.max(0.1, Math.cos(grain.latitude * RAD));
    grain.path.push(this.projector.locate(grain));
    if (grain.path.length > TRAIL) grain.path.shift();
  }

  private sow(): void {
    this.grains = this.wind && this.projector.width > 0 ? Array.from({ length: this.most }, () => this.born()) : [];
  }

  /** Nasce em um ponto da tela, para a densidade ser a mesma em qualquer zoom. */
  private born(): Grain {
    const { width, height } = this.projector;
    const life = 30 + Math.random() * 70;
    for (let attempt = 0; attempt < 6; attempt++) {
      const [x, y] = [Math.random() * width, Math.random() * height];
      const { lng: longitude, lat: latitude } = this.map.unproject([x, y]);
      const spot = this.projector.locate({ longitude, latitude });
      const [backX, backY] = this.projector.project(spot);
      // Fora do globo, o mapa responde com o ponto mais próximo da borda.
      if (Math.hypot(backX - x, backY - y) < 3) return { longitude, latitude, path: [spot], life };
    }
    return { longitude: 0, latitude: 0, path: [[0, 0, 0]], life: 0 };
  }
}
