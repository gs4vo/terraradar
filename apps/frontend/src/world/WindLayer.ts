import type { Map as MapLibreMap } from "maplibre-gl";
import { prefersReducedMotion } from "../lib/math";
import { WIND_COLORS, windAt, WindField } from "../lib/wind";

interface Speck {
  longitude: number;
  latitude: number;
  x: number;
  y: number;
  age: number;
}

const FRAME_MS = 33;
const LIFE = 70;
/** Quantos pontos na tela por quadro anda um vento de 1 km/h. */
const PACE = 0.035;
const FEWEST = 220;
/** Quem pede menos animação vê o desenho pronto, parado. */
const STILL_FRAMES = 45;

/** Riscos que correm com o vento, desenhados por cima do mapa. Diminui a quantidade sozinho em aparelhos lentos. */
export class WindLayer {
  private readonly canvas = document.createElement("canvas");
  private readonly context = this.canvas.getContext("2d")!;
  private specks: Speck[] = [];
  private count: number;
  private frame = 0;
  private last = 0;
  private slow = 0;
  private readonly still = prefersReducedMotion();

  constructor(
    private readonly map: MapLibreMap,
    private readonly field: WindField
  ) {
    const { clientWidth, clientHeight } = map.getContainer();
    this.count = Math.round(Math.max(500, Math.min(2000, (clientWidth * clientHeight) / 420)));
    this.canvas.className = "wind-canvas";
    map.getCanvasContainer().append(this.canvas);
    map.on("movestart", this.pause);
    map.on("moveend", this.restart);
    map.on("resize", this.restart);
    if (!map.isMoving()) this.restart();
  }

  remove(): void {
    this.pause();
    this.map.off("movestart", this.pause);
    this.map.off("moveend", this.restart);
    this.map.off("resize", this.restart);
    this.canvas.remove();
  }

  private readonly pause = () => {
    cancelAnimationFrame(this.frame);
    this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
  };

  private readonly restart = () => {
    this.pause();
    const { clientWidth, clientHeight } = this.map.getContainer();
    if (clientWidth === 0) return;
    const scale = Math.min(devicePixelRatio, 1.5);
    this.canvas.width = clientWidth * scale;
    this.canvas.height = clientHeight * scale;
    this.context.scale(scale, scale);
    this.context.lineCap = "round";
    this.specks = Array.from({ length: this.count }, () => this.born(Math.random() * LIFE));
    if (this.still) {
      for (let i = 0; i < STILL_FRAMES; i++) this.draw(false);
      return;
    }
    this.last = 0;
    this.frame = requestAnimationFrame(this.tick);
  };

  private readonly tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick);
    const passed = now - this.last;
    if (passed < FRAME_MS - 4 || !this.map.getContainer().offsetParent) return;
    this.last = now;
    this.draw(true);
    // Depois de vários quadros atrasados seguidos, tira um terço dos riscos.
    this.slow = passed > 55 && passed < 1000 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    if (this.slow < 12 || this.count <= FEWEST) return;
    this.slow = 0;
    this.count = Math.max(FEWEST, Math.round(this.count * 0.66));
    this.specks.length = Math.min(this.specks.length, this.count);
  };

  private draw(fade: boolean): void {
    const { context, map } = this;
    const { clientWidth, clientHeight } = map.getContainer();
    if (fade) {
      // Apaga um pouco do que já estava desenhado: é o que faz o rastro.
      context.globalCompositeOperation = "destination-in";
      context.fillStyle = "rgba(0, 0, 0, 0.92)";
      context.fillRect(0, 0, clientWidth, clientHeight);
      context.globalCompositeOperation = "source-over";
    }
    const degrees = (PACE * 360) / (512 * 2 ** map.getZoom()) * Math.cos((map.getCenter().lat * Math.PI) / 180);
    const lines = WIND_COLORS.map(() => new Path2D());
    this.specks.forEach((speck, i) => {
      const [east, north] = windAt(this.field, speck);
      const latitude = speck.latitude + north * degrees;
      const longitude = speck.longitude + (east * degrees) / Math.max(0.1, Math.cos((speck.latitude * Math.PI) / 180));
      if (Math.abs(latitude) > 86) {
        this.specks[i] = this.born();
        return;
      }
      const { x, y } = map.project([longitude, latitude]);
      const jump = Math.hypot(x - speck.x, y - speck.y);
      // Um salto grande é um risco que passou para o outro lado do globo.
      if (speck.age > LIFE || jump > 24) {
        this.specks[i] = this.born();
        return;
      }
      const speed = Math.hypot(east, north);
      const path = lines[WIND_COLORS.findIndex(([limit]) => speed <= limit)]!;
      path.moveTo(speck.x, speck.y);
      path.lineTo(x, y);
      Object.assign(speck, { longitude, latitude, x, y, age: speck.age + 1 });
    });
    context.lineWidth = 1.5;
    lines.forEach((path, i) => {
      context.strokeStyle = WIND_COLORS[i]![1];
      context.stroke(path);
    });
  }

  /** Nasce em um ponto da tela, para a densidade ser a mesma em qualquer zoom. */
  private born(age = 0): Speck {
    const { clientWidth, clientHeight } = this.map.getContainer();
    for (let attempt = 0; attempt < 6; attempt++) {
      const [x, y] = [Math.random() * clientWidth, Math.random() * clientHeight];
      const place = this.map.unproject([x, y]);
      const back = this.map.project(place);
      // Fora do globo, o mapa responde com o ponto mais próximo da borda.
      if (Math.hypot(back.x - x, back.y - y) < 2) return { longitude: place.lng, latitude: place.lat, x, y, age };
    }
    return { longitude: 0, latitude: 0, x: -99, y: -99, age: LIFE + 1 };
  }
}
