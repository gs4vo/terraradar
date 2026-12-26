import { HOURS_SHOWN, hourOf } from "../lib/forecast";
import { moonAt, moonPath } from "../lib/moon";
import { currentMe } from "../lib/me";
import { clamp, prefersReducedMotion } from "../lib/math";
import { Forecast } from "../lib/types";
import { drawAmbient } from "./ambient";
import { stroke } from "./draw";
import { drawFestive } from "./festive";
import { drawLandscape, LandscapeId, random } from "./landscapes";
import { occasionAt } from "./occasions";
import { skyAt, SkyState } from "./sky";
import { landscapeBox, Street } from "./street";

export interface Place {
  inBrazil: boolean;
  southern: boolean;
}

const LAST = HOURS_SHOWN - 1;
const FULL_DAY_MS = 9600;

export interface SceneElements {
  /** Recebe as cores como variáveis CSS. */
  root: HTMLElement;
  sky: HTMLElement;
  art: SVGSVGElement;
  street: HTMLCanvasElement;
  rain: HTMLCanvasElement;
  flash: HTMLElement;
  ambient: HTMLCanvasElement;
}

interface Geometry {
  width: number;
  height: number;
  padding: number;
  low: number;
  high: number;
}

/**
 * A paisagem é a previsão: o relevo é a temperatura das próximas 24 horas e o céu mostra a hora escolhida.
 * O React cuida dos textos; aqui fica só o que muda a cada quadro.
 */
export class SkyScene {
  private forecast?: Forecast;
  private landscape: LandscapeId = "interior";
  private place: Place = { inBrazil: true, southern: true };
  private geometry?: Geometry;
  private state?: SkyState;
  private streetLife?: Street;
  private time = 0;
  private playing = false;
  private animation = 0;
  private frame = 0;
  private lastFrame = 0;
  private nextBolt = 0;
  private drag?: { x: number; y: number; time: number; moved: boolean };
  private readonly drops = Array.from({ length: 130 }, () => [Math.random(), Math.random(), 0.7 + Math.random() * 0.6]);
  private readonly observer: ResizeObserver;
  private readonly abort = new AbortController();

  constructor(
    private readonly el: SceneElements,
    private readonly onChange: (time: number, playing: boolean) => void
  ) {
    this.observer = new ResizeObserver(() => this.build());
    this.observer.observe(el.sky);

    const options = { signal: this.abort.signal, passive: true };
    el.sky.addEventListener("pointerdown", (event) => this.dragStart(event), options);
    addEventListener("pointermove", (event) => this.dragMove(event), options);
    addEventListener("pointerup", (event) => this.dragEnd(event), options);
    addEventListener("pointercancel", () => this.dragCancel(), options);
    addEventListener("scroll", () => this.wake(), options);
    document.addEventListener("visibilitychange", () => this.wake(), options);
  }

  destroy(): void {
    this.abort.abort();
    this.observer.disconnect();
    cancelAnimationFrame(this.animation);
    cancelAnimationFrame(this.frame);
  }

  setForecast(forecast: Forecast, landscape: LandscapeId, place: Place, reset: boolean): void {
    this.forecast = forecast;
    this.landscape = landscape;
    this.place = place;
    if (reset) {
      cancelAnimationFrame(this.animation);
      this.playing = false;
      this.time = 0;
    }
    this.build();
  }

  goTo(hour: number, duration = 600): void {
    this.playing = false;
    this.animate(clamp(hour, 0, LAST), duration, (p) => 1 - (1 - p) ** 3);
  }

  togglePlay(): void {
    if (this.playing) {
      this.goTo(Math.round(this.time), 200);
    } else if (this.time > LAST - 0.1) {
      this.goTo(0, 700);
    } else {
      this.playing = true;
      this.animate(LAST, ((LAST - this.time) / LAST) * FULL_DAY_MS, (p) => p);
    }
  }

  private animate(target: number, duration: number, ease: (progress: number) => number): void {
    cancelAnimationFrame(this.animation);
    const from = this.time;
    const start = performance.now();
    const step = (now: number) => {
      const progress = clamp((now - start) / Math.max(1, duration));
      this.time = from + (target - from) * ease(progress);
      if (progress >= 1) this.playing = false;
      this.update();
      if (progress < 1) this.animation = requestAnimationFrame(step);
    };
    this.animation = requestAnimationFrame(step);
  }

  private hourX(index: number): number {
    const { width, padding } = this.geometry!;
    return padding + ((width - 2 * padding) * index) / LAST;
  }

  /** Curva suave (Catmull-Rom) que passa exatamente pela temperatura de cada hora. */
  private ridgeY(time: number): number {
    const { height, low, high } = this.geometry!;
    const hours = this.forecast!.hours;
    const index = Math.min(LAST - 1, Math.floor(time));
    const f = time - index;
    const value = (i: number) => hours[clamp(i, 0, LAST)]!.temperature;
    const [a, b, c, d] = [value(index - 1), value(index), value(index + 1), value(index + 2)] as const;
    const temperature = 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3);
    // Pelo menos 6° de escala: um dia estável tem que parecer estável.
    const range = Math.max(6, high - low);
    const middle = (high + low) / 2;
    return height - 132 - ((temperature - middle) / range) * 56;
  }

  private build(): void {
    const { sky, art, rain, street, ambient } = this.el;
    const width = sky.clientWidth;
    const height = sky.clientHeight;
    if (!this.forecast || width === 0) return;

    const hours = this.forecast.hours.slice(0, HOURS_SHOWN);
    const temperatures = hours.map((hour) => hour.temperature);
    this.geometry = {
      width,
      height,
      padding: Math.max(30, (width - 1040) / 2),
      low: Math.min(...temperatures),
      high: Math.max(...temperatures)
    };

    const wide = width > 700;
    const next = random(77);
    const samples = Array.from({ length: LAST * 4 + 1 }, (_, i) => i / 4);
    const line = `M0 ${this.ridgeY(0)}${samples
      .map((time) => `L${this.hourX(time).toFixed(1)} ${this.ridgeY(time).toFixed(1)}`)
      .join("")}L${width} ${this.ridgeY(LAST)}`;
    const box = landscapeBox(width, height);
    const clouds = [
      [0.86, height * 0.35, 0.8],
      [wide ? 0.55 : 0.8, height * (wide ? 0.5 : 0.41), 0.5],
      [1, height * 0.47, 0.9],
      [wide ? 0.42 : 0.2, wide ? height * 0.3 : Math.max(height * 0.52, 355), 0.65],
      [wide ? 0.7 : 0.78, height * (wide ? 0.43 : 0.56), 0.55]
    ] as const;

    art.innerHTML = `
      <g style="opacity:var(--night)">${Array.from({ length: wide ? 90 : 42 }, (_, i) => {
        const twinkle = i % 4 ? "" : ` class="twinkle" style="animation-delay:${-i * 0.37}s"`;
        return `<circle${twinkle} cx="${Math.round(next() * width)}" cy="${Math.round(next() * height * 0.6)}" r="${(0.6 + next()).toFixed(1)}" fill="#fff" opacity="${(0.4 + next() * 0.6).toFixed(1)}"/>`;
      }).join("")}<path class="shooting" d="M${width * 0.92} ${height * 0.16}l46-23" stroke="#fff" stroke-width="2" stroke-linecap="round"/></g>
      <g data-part="sun"><circle class="halo" r="62" fill="#fff0b0" opacity=".3"/><circle r="36" fill="#ffd257"/></g>
      <g data-part="moon"><circle r="33" fill="#fff0c4" opacity=".14"/><path d="${moonPath(moonAt(Date.now()), this.place.southern, 33)}" fill="#fff0c4"/></g>
      <g data-part="clouds">${clouds.map(([x, y, size]) => cloud(width * x, y, size * (wide ? 1.35 : 1))).join("")}</g>
      <g class="birds" style="--span:${width + 90}px">${[0, -17].map((delay, row) => flock(height * (0.52 + row * 0.07), delay, 4 - row)).join("")}</g>
      <path class="far" opacity=".55" d="M0 ${height - 190}C${width * 0.15} ${height - 240} ${width * 0.3} ${height - 225} ${width * 0.45} ${height - 195}S${width * 0.8} ${height - 245} ${width} ${height - 200}V${height}H0z"/>
      ${wide ? `<path class="far" d="M0 ${height - 150}C${width * 0.2} ${height - 215} ${width * 0.35} ${height - 170} ${width * 0.6} ${height - 140}V${height}H0z"/>` : ""}
      <g transform="translate(${box.left} ${box.base}) scale(${box.scale})">${drawLandscape(this.landscape)}</g>
      <path d="${line}V${height + 2}H0z" fill="var(--ground)"/>
      <path d="${line}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>
      <g transform="translate(0 8)" fill="none"><path d="${line}" stroke="#000" stroke-opacity=".28" stroke-width="13"/><path d="${line}" stroke="#fff" stroke-opacity=".3" stroke-width="1.2" stroke-dasharray="7 9"/></g>
      ${hours
        .map((hour, i) => {
          if (i % 3) return "";
          const x = this.hourX(i);
          const temperature = Math.round(i ? hour.temperature : this.forecast!.now.temperature);
          return `<text x="${x}" y="${this.ridgeY(i) + 37}">${temperature}°</text><text class="axis" x="${x}" y="${height - 28}">${
            i ? `${hourOf(hour.time)}h` : "Agora"
          }</text>${hour.rainChance >= 10 ? `<text class="axis rain" x="${x}" y="${height - 10}">${hour.rainChance}%</text>` : ""}`;
        })
        .join("")}
      <g data-part="marker"><path d="M0 6V-32" stroke="#ffd257" stroke-width="2.5"/><circle cy="-38" r="9" fill="#ffd257" stroke="#fff" stroke-width="3"/></g>`;

    const density = Math.min(2, devicePixelRatio || 1);
    rain.width = width;
    rain.height = height;
    street.width = width * density;
    street.height = height * density;
    ambient.width = width;
    ambient.height = ambient.clientHeight;
    this.streetLife = new Street(width);
    this.update();
  }

  private update(): void {
    if (!this.geometry || !this.forecast) return;
    const { width, height } = this.geometry;
    const sky = skyAt(this.forecast, this.time);
    this.state = sky;

    const { style } = this.el.root;
    ["--sky-top", "--sky-low", "--far", "--near", "--ground"].forEach((name, i) => style.setProperty(name, sky.palette[i]!));
    style.setProperty("--night", sky.night.toFixed(2));
    style.setProperty("--birds", sky.rain || sky.snow ? "0" : (clamp(sky.daylight / 0.8) * 0.9).toFixed(2));
    style.setProperty("--cloud", sky.cloudColor);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", sky.palette[0]);

    const part = (name: string) => this.el.art.querySelector<SVGGElement>(`[data-part="${name}"]`)!;
    // No celular o texto ocupa a metade esquerda: sol e lua passam só do lado direito.
    const start = width > 700 ? 0.52 : 0.7;
    const arc = (progress: number) => {
      const outside = progress < 0 || progress > 1;
      const rise = Math.sin(Math.PI * clamp(progress, -0.15, 1.15)) ** 2 * (outside ? -1 : 1);
      return `translate(${(width * (start + (0.9 - start) * clamp(progress, -0.15, 1.15))).toFixed(1)} ${(height - 170 - (height - 300) * rise).toFixed(1)})`;
    };
    const sun = part("sun");
    sun.setAttribute("transform", arc(sky.sun));
    sun.style.opacity = String(sky.daylight > -0.6 ? (sky.storm ? 0.35 : 1 - sky.clouds * 0.25) : 0);
    const moon = part("moon");
    moon.setAttribute("transform", arc(sky.moon));
    moon.style.opacity = String(clamp(-sky.daylight / 0.8));
    Array.from(part("clouds").children).forEach((element, i) => {
      (element as SVGElement).style.opacity = String(clamp(sky.clouds * 5.5 - i) * (sky.night > 0.5 ? 0.6 : 0.95));
    });
    part("marker").setAttribute("transform", `translate(${this.hourX(this.time).toFixed(1)} ${this.ridgeY(this.time).toFixed(1)})`);

    this.onChange(this.time, this.playing);
    this.wake();
  }

  /** O laço de animação só existe enquanto há algo visível para animar. */
  private wake(): void {
    if (!this.frame && this.isVisible()) {
      this.lastFrame = performance.now();
      this.frame = requestAnimationFrame((now) => this.tick(now));
    }
  }

  private isVisible(): boolean {
    return !document.hidden && Boolean(this.geometry) && this.el.sky.clientWidth > 0;
  }

  private tick(now: number): void {
    this.frame = 0;
    if (!this.isVisible() || !this.state) return;

    const still = prefersReducedMotion();
    const delta = still ? 0 : Math.min(50, now - this.lastFrame) / 1000;
    const seconds = still ? 3 : now / 1000;
    this.lastFrame = now;

    if (this.el.sky.getBoundingClientRect().bottom > 0) {
      this.drawStreet(seconds, delta);
      this.drawWeather(now, delta);
    }
    const { ambient } = this.el;
    if (ambient.getBoundingClientRect().top < innerHeight) {
      drawAmbient(ambient.getContext("2d")!, ambient.width, ambient.height, this.state, seconds, delta);
    }
    if (!still) this.frame = requestAnimationFrame((next) => this.tick(next));
  }

  private drawStreet(seconds: number, delta: number): void {
    const { width, height, padding } = this.geometry!;
    const canvas = this.el.street;
    const g = canvas.getContext("2d")!;
    const density = canvas.width / width;
    g.setTransform(density, 0, 0, density, 0, 0);
    g.clearRect(0, 0, width, height);
    g.lineCap = g.lineJoin = "round";
    const sky = this.state!;
    const roadY = (x: number) => this.ridgeY(clamp(((x - padding) / (width - 2 * padding)) * LAST, 0, LAST));
    const occasion = occasionAt(this.forecast!.hours[Math.round(this.time)]!.time, this.place.inBrazil);
    drawFestive(g, occasion, { width, height, roadY, night: sky.night, seconds, wet: sky.rain || sky.snow });
    this.streetLife!.draw(g, {
      width,
      height,
      roadY,
      landscape: this.landscape,
      sky,
      seconds,
      delta,
      planes: !occasion.santa && !sky.storm,
      me: currentMe()
    });
  }

  private drawWeather(now: number, delta: number): void {
    const canvas = this.el.rain;
    const g = canvas.getContext("2d")!;
    const { width, height } = canvas;
    const sky = this.state!;
    g.clearRect(0, 0, width, height);
    if (!sky.rain && !sky.snow) return;

    const top = height * 0.4;
    const span = height * 0.38;
    const drops = this.drops.slice(0, sky.storm ? 130 : sky.heavy ? 100 : 50);
    g.globalAlpha = sky.snow ? 0.85 : 0.6;
    g.lineCap = "round";
    g.lineWidth = 1.6;
    g.strokeStyle = "#dff2ff";
    g.fillStyle = "#fff";
    for (const drop of drops) {
      const [x0, , size] = drop as [number, number, number];
      drop[1] = (drop[1]! + delta * (sky.snow ? 0.14 : 1.5) * size) % 1;
      const y = top + drop[1] * span;
      if (sky.snow) {
        const x = x0 * width + Math.sin(now / 900 + x0 * 40) * 9;
        g.beginPath();
        g.arc(x, y, 2 * size, 0, Math.PI * 2);
        g.fill();
      } else {
        const x = x0 * (width + 60) - drop[1] * 50;
        stroke(g, x, y, x - 3.5 * size, y + 15 * size);
      }
    }

    if (sky.storm && delta > 0 && now > this.nextBolt) {
      if (this.nextBolt) {
        this.el.flash.style.opacity = "0.35";
        setTimeout(() => (this.el.flash.style.opacity = "0"), 90);
      }
      this.nextBolt = now + 5000 + Math.random() * 4000;
    }
  }

  private dragStart(event: PointerEvent): void {
    if (!this.geometry || (event.target as Element).closest("button, a, input, .frame-face")) return;
    this.drag = { x: event.clientX, y: event.clientY, time: this.time, moved: false };
  }

  private dragMove(event: PointerEvent): void {
    if (!this.drag) return;
    const distance = event.clientX - this.drag.x;
    if (!this.drag.moved) {
      if (Math.abs(distance) < 5) return;
      this.drag.moved = true;
      this.playing = false;
      cancelAnimationFrame(this.animation);
    }
    const { width, padding } = this.geometry!;
    this.time = clamp(this.drag.time + (distance / (width - 2 * padding)) * LAST, 0, LAST);
    this.update();
  }

  private dragEnd(event: PointerEvent): void {
    if (!this.drag) return;
    const { moved, y } = this.drag;
    this.drag = undefined;
    if (moved) {
      this.goTo(Math.round(this.time), 180);
      return;
    }
    const { width, height, padding } = this.geometry!;
    const box = this.el.sky.getBoundingClientRect();
    if (y - box.top > height - 190 && y < box.bottom) {
      this.goTo(Math.round(((event.clientX - box.left - padding) / (width - 2 * padding)) * LAST), 500);
    }
  }

  private dragCancel(): void {
    if (this.drag?.moved) this.goTo(Math.round(this.time), 180);
    this.drag = undefined;
  }
}

const cloud = (x: number, y: number, scale: number) =>
  `<g class="drift"><g transform="translate(${x} ${y}) scale(${scale})"><path d="M-70 24a26 26 0 0 1 8-51A42 42 0 0 1 18-44 32 32 0 0 1 66-20 23 23 0 0 1 70 24z" fill="var(--cloud)"/><path d="M-70 24a26 26 0 0 1-22-13C-50 17 40 17 91 9A23 23 0 0 1 70 24z" fill="var(--sky-low)" opacity=".5"/></g></g>`;

const flock = (y: number, delay: number, size: number) =>
  `<g transform="translate(0 ${y})"><g class="fly" style="animation-delay:${delay}s">${[
    [0, 0],
    [-20, 9],
    [-24, -9],
    [-42, 16]
  ]
    .slice(0, size)
    .map(
      ([dx, dy], i) =>
        `<g transform="translate(${dx} ${dy})"><path class="flap" style="animation-delay:${-i * 0.17}s" d="M-9 0q5-7 9 0q4-7 9 0" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></g>`
    )
    .join("")}</g></g>`;
