import { GeoJSONSource, ImageSource, Map as MapLibreMap, PointLike, setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Feature, FeatureCollection } from "geojson";
import { prefersReducedMotion } from "../lib/math";
import { Radar } from "../lib/radar";
import { nextLap, stationAt } from "../lib/station";
import { Aurora, SkySnapshot, StationPoint, WorldEvent } from "../lib/types";
import { eventColor, importance, isActive, KINDS, magnitudeText } from "../lib/worldEvents";
import { auroraImage, MAX_LATITUDE } from "./aurora";
import { ALERT_OPACITY, EMPTY, mapStyle } from "./mapStyle";
import { nightSide } from "./night";

setWorkerUrl(workerUrl);

const DAY = 86_400_000;
const NIGHT_REFRESH = 60_000;
const STATION_REFRESH = 1000;
const RADAR_OPACITY = 0.85;
/** Em telas grandes, imagens esticadas: em tamanho normal, o filme passaria do limite de 100 por minuto. */
const RADAR_TILE_SIZE = innerWidth >= 820 ? 1024 : 512;
/** Mais perto que isso o RainViewer não tem imagem: o mapa amplia a última. */
const RADAR_MAX_ZOOM = 7;
const TAP_TOLERANCE = 14;

/** Escolher a estação funciona como escolher um evento, com este nome. */
export const STATION_ID = "station";

export type LayerId = "night" | "aurora" | "station" | "plates" | "tracks";
export type Projection = "globe" | "mercator";

export interface Padding {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

const LAYERS: Record<LayerId, string[]> = {
  night: ["night"],
  aurora: ["aurora"],
  station: ["station", "station-path"],
  plates: ["plates"],
  tracks: ["track-line", "track-point"]
};

/** Dois painéis solares e o corpo da estação. */
export const STATION = {
  color: "#5b2fb0",
  symbol:
    '<path d="M3 6h5v12H3zM16 6h5v12h-5zM3 12h5M16 12h5M8 12h8M10 9h4v6h-4z" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/>'
};

const collection = (features: Feature[]): FeatureCollection => ({ type: "FeatureCollection", features });
const point = (event: WorldEvent, properties: Record<string, unknown>): Feature => ({
  type: "Feature",
  properties,
  geometry: { type: "Point", coordinates: [event.longitude, event.latitude] }
});

/** Tudo que conversa com o MapLibre. O React só diz o que mostrar. */
export class WorldMap {
  private readonly map: MapLibreMap;
  private readonly nightTimer: number;
  private readonly stationTimer: number;
  private aurora?: Aurora;
  private station: StationPoint[] = [];
  private radar?: Radar;
  private radarFrame = 0;
  private ready = false;
  private events: WorldEvent[] = [];
  private selected?: WorldEvent;
  private visible: Record<LayerId, boolean> = { night: true, aurora: true, station: true, plates: false, tracks: true };
  private platesLoaded = false;

  constructor(
    container: HTMLElement,
    projection: Projection,
    handlers: { onReady: () => void; onPick: (id: string) => void; onTap: () => void }
  ) {
    this.map = new MapLibreMap({
      container,
      style: mapStyle(projection),
      center: [-52, 2],
      zoom: 1,
      minZoom: 0.3,
      maxZoom: 18,
      maxPitch: 60,
      attributionControl: false,
      locale: { "Map.Title": "Mapa dos eventos" }
    });

    // Falha em um bloco do mapa não derruba o resto: ele tenta de novo ao mover.
    this.map.on("error", (event) => console.warn("Mapa:", event.error?.message));
    this.map.once("style.load", () => {
      void this.addIcons().then(() => {
        this.ready = true;
        this.paint();
        this.paintSky();
        this.paintRadar();
        (Object.keys(LAYERS) as LayerId[]).forEach((layer) => this.setLayer(layer, this.visible[layer]));
        handlers.onReady();
      });
    });
    this.map.on("click", (event) => {
      handlers.onTap();
      const id = this.hit(event.point.x, event.point.y);
      if (id) handlers.onPick(id);
    });
    this.map.on("mousemove", (event) => {
      this.map.getCanvas().style.cursor = this.hit(event.point.x, event.point.y) ? "pointer" : "";
    });
    this.nightTimer = window.setInterval(() => {
      if (!container.offsetParent) return;
      this.source("night")?.setData(nightSide());
      this.paintSky();
    }, NIGHT_REFRESH);
    this.stationTimer = window.setInterval(() => {
      if (this.visible.station && container.offsetParent) this.paintStation();
    }, STATION_REFRESH);
  }

  destroy(): void {
    clearInterval(this.nightTimer);
    clearInterval(this.stationTimer);
    this.map.remove();
  }

  resize(): void {
    this.map.resize();
  }

  zoom(direction: 1 | -1): void {
    if (direction > 0) this.map.zoomIn();
    else this.map.zoomOut();
  }

  setProjection(projection: Projection): void {
    if (this.ready) this.map.setProjection({ type: projection });
  }

  setLayer(layer: LayerId, visible: boolean): void {
    this.visible[layer] = visible;
    if (!this.ready) return;
    if (layer === "plates" && visible && !this.platesLoaded) {
      this.platesLoaded = true;
      this.source("plates")?.setData("/plates.json");
    }
    LAYERS[layer].forEach((id) => this.map.getLayer(id) && this.map.setLayoutProperty(id, "visibility", visible ? "visible" : "none"));
  }

  setEvents(events: WorldEvent[], selected?: WorldEvent): void {
    this.events = events;
    this.selected = selected;
    this.paint();
  }

  setSky(sky: SkySnapshot): void {
    this.aurora = sky.aurora ?? undefined;
    this.station = sky.station;
    this.paintSky();
  }

  setRadar(radar?: Radar): void {
    if (radar === this.radar) return;
    this.removeRadar();
    this.radar = radar;
    this.radarFrame = (radar?.frames.length ?? 1) - 1;
    // As áreas coloridas dos avisos esconderiam a chuva: com o radar fica só o contorno delas.
    if (this.ready) this.map.setPaintProperty("alert-fill", "fill-opacity", radar ? 0 : ALERT_OPACITY);
    // No meio de um voo, cada parada baixaria imagens à toa.
    if (this.ready && this.map.isMoving()) void this.map.once("moveend").then(() => this.paintRadar());
    else this.paintRadar();
  }

  showRadarFrame(index: number): void {
    this.radarFrame = index;
    if (!this.radar || !this.ready || !this.map.getSource("radar-coverage")) return;
    this.addRadarFrame(index);
    this.radar.frames.forEach((_, i) => {
      if (this.map.getLayer(`radar-${i}`)) this.map.setPaintProperty(`radar-${i}`, "raster-opacity", i === index ? RADAR_OPACITY : 0);
    });
  }

  /** Baixa todas as imagens antes de começar o filme, para ele não piscar. */
  async preloadRadar(): Promise<void> {
    if (!this.radar || !this.ready) return;
    this.radar.frames.forEach((_, index) => this.addRadarFrame(index));
    await Promise.race([this.map.once("idle"), new Promise((resolve) => setTimeout(resolve, 8000))]);
  }

  flyToPlace(longitude: number, latitude: number, padding: Padding): void {
    this.map.flyTo({ center: [longitude, latitude], zoom: 4.6, padding, duration: prefersReducedMotion() ? 0 : 1800 });
  }

  flyToStation(padding: Padding): void {
    const point = stationAt(this.station, Date.now());
    if (!point) return;
    this.map.flyTo({
      center: [point.longitude, point.latitude],
      zoom: Math.min(Math.max(this.map.getZoom(), 2.2), 4),
      padding,
      duration: prefersReducedMotion() ? 0 : 1800
    });
  }

  home(padding: Padding): void {
    const { clientWidth, clientHeight } = this.map.getContainer();
    const width = clientWidth - padding.left - padding.right;
    const height = clientHeight - padding.top - padding.bottom;
    this.map.flyTo({
      center: [-52, 2],
      zoom: Math.log2((Math.max(120, Math.min(width, height)) * 0.94 * Math.PI) / 512),
      bearing: 0,
      pitch: 0,
      padding,
      duration: prefersReducedMotion() ? 0 : 1400
    });
  }

  flyTo(event: WorldEvent, padding: Padding): void {
    const duration = prefersReducedMotion() ? 0 : 1800;
    if (event.area) {
      const points = event.area.flat(2);
      const longitudes = points.map(([x]) => x);
      const latitudes = points.map(([, y]) => y);
      const camera = this.map.cameraForBounds(
        [Math.min(...longitudes), Math.min(...latitudes), Math.max(...longitudes), Math.max(...latitudes)],
        { padding: { top: padding.top + 16, bottom: padding.bottom + 16, left: padding.left + 16, right: padding.right + 16 }, maxZoom: 7 }
      );
      // O enquadramento já conta com o painel: a folga guardada de um voo anterior desviaria o centro.
      if (camera) this.map.flyTo({ ...camera, padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration });
      return;
    }
    this.map.flyTo({
      center: [event.longitude, event.latitude],
      zoom: Math.max(Math.min(this.map.getZoom(), 9), event.kind === "storm" || event.kind === "drought" ? 3.2 : 4.6),
      padding,
      duration
    });
  }

  private source(id: string): GeoJSONSource | undefined {
    return this.map.getSource<GeoJSONSource>(id);
  }

  private hit(x: number, y: number): string | undefined {
    if (!this.ready) return undefined;
    const box: [PointLike, PointLike] = [
      [x - TAP_TOLERANCE, y - TAP_TOLERANCE],
      [x + TAP_TOLERANCE, y + TAP_TOLERANCE]
    ];
    const [best] = this.map
      .queryRenderedFeatures(box, { layers: ["station", "quakes", "icons"] })
      .sort((a, b) => Number(b.properties.importance) - Number(a.properties.importance));
    // As áreas dos avisos são enormes: só contam quando não há nada em cima.
    const [area] = best
      ? []
      : this.map
          .queryRenderedFeatures([x, y], { layers: ["alert-fill"] })
          .sort((a, b) => Number(b.properties.importance) - Number(a.properties.importance));
    const found = best ?? area;
    return found && String(found.properties.id);
  }

  private paint(): void {
    if (!this.ready) return;
    const now = Date.now();
    // O mais importante por último, para ficar por cima.
    const painted = [...this.events].reverse();
    const features = painted.filter((event) => !event.area).map((event) =>
      point(event, {
        id: event.id,
        kind: event.kind,
        magnitude: event.magnitude ?? 0,
        label: event.kind === "quake" ? magnitudeText(event.magnitude) : event.kind === "flood" || event.kind === "drought" ? `${event.title}: ${event.place ?? ""}` : event.title,
        color: eventColor(event),
        importance: importance(event),
        recent: now - Date.parse(event.time) < DAY
      })
    );
    this.source("events")?.setData(collection(features));
    this.source("alerts")?.setData(
      collection(
        painted
          .filter((event) => event.area && (isActive(event, now) || event.id === this.selected?.id))
          .map((event) => ({
            type: "Feature",
            properties: {
              id: event.id,
              color: eventColor(event),
              edge: event.level === 1 ? "#b58a00" : event.level === 2 ? "#c25a00" : "#8c0f10",
              importance: importance(event),
              selected: event.id === this.selected?.id
            },
            geometry: { type: "MultiPolygon", coordinates: event.area! }
          }))
      )
    );
    this.source("tracks")?.setData(
      collection(
        this.events.flatMap(({ track }): Feature[] =>
          track && track.length > 1
            ? [
                { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: track } },
                ...track.map((coordinates): Feature => ({ type: "Feature", properties: {}, geometry: { type: "Point", coordinates } }))
              ]
            : []
        )
      )
    );
    this.source("selected")?.setData(
      this.selected && !this.selected.area ? collection([point(this.selected, { magnitude: this.selected.magnitude ?? 5.5 })]) : EMPTY
    );
  }

  private paintSky(): void {
    if (!this.ready) return;
    this.paintStation();
    this.source("station-path")?.setData(
      collection([{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: nextLap(this.station, Date.now()) } }])
    );

    const existing = this.map.getSource<ImageSource>("aurora");
    if (!this.aurora) {
      if (existing) this.map.setLayoutProperty("aurora", "visibility", "none");
      return;
    }
    const url = auroraImage(this.aurora, Date.now());
    if (existing) {
      existing.updateImage({ url });
      this.setLayer("aurora", this.visible.aurora);
      return;
    }
    this.map.addSource("aurora", {
      type: "image",
      url,
      coordinates: [[-180, MAX_LATITUDE], [180, MAX_LATITUDE], [180, -MAX_LATITUDE], [-180, -MAX_LATITUDE]]
    });
    this.map.addLayer(
      {
        id: "aurora",
        type: "raster",
        source: "aurora",
        layout: { visibility: this.visible.aurora ? "visible" : "none" },
        paint: { "raster-fade-duration": 0, "raster-opacity": ["interpolate", ["linear"], ["zoom"], 5, 1, 8, 0] }
      },
      "alert-fill"
    );
  }

  private paintRadar(): void {
    if (!this.radar || !this.ready || this.map.getSource("radar-coverage")) return;
    this.map.addSource("radar-coverage", { type: "raster", tiles: [this.radar.coverage], tileSize: 1024, maxzoom: 5 });
    this.map.addLayer(
      { id: "radar-coverage", type: "raster", source: "radar-coverage", paint: { "raster-opacity": 0.16 } },
      "alert-fill"
    );
    this.showRadarFrame(this.radarFrame);
  }

  private addRadarFrame(index: number): void {
    const id = `radar-${index}`;
    const frame = this.radar?.frames[index];
    if (!frame || this.map.getSource(id)) return;
    this.map.addSource(id, { type: "raster", tiles: [frame.tiles], tileSize: RADAR_TILE_SIZE, maxzoom: RADAR_MAX_ZOOM });
    this.map.addLayer(
      { id, type: "raster", source: id, paint: { "raster-opacity": 0, "raster-opacity-transition": { duration: 0 }, "raster-fade-duration": 0 } },
      "plates"
    );
  }

  private removeRadar(): void {
    if (!this.ready || !this.radar) return;
    ["radar-coverage", ...this.radar.frames.map((_, index) => `radar-${index}`)].forEach((id) => {
      if (this.map.getLayer(id)) this.map.removeLayer(id);
      if (this.map.getSource(id)) this.map.removeSource(id);
    });
  }

  private paintStation(): void {
    if (!this.ready) return;
    const now = stationAt(this.station, Date.now());
    this.source("station")?.setData(
      now
        ? collection([
            {
              type: "Feature",
              properties: { id: STATION_ID, importance: 30 },
              geometry: { type: "Point", coordinates: [now.longitude, now.latitude] }
            }
          ])
        : EMPTY
    );
  }

  private async addIcons(): Promise<void> {
    await Promise.all(
      [...(["storm", "volcano", "fire", "flood", "drought", "tsunami"] as const), "station" as const].map(async (kind) => {
        const { color, symbol } = kind === "station" ? STATION : KINDS[kind];
        const image = new Image(72, 72);
        image.src = `data:image/svg+xml,${encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" fill="${color}" stroke="#fff" stroke-width="2.5"/><g transform="translate(6 6)">${symbol}</g></svg>`
        )}`;
        await image.decode();
        if (!this.map.hasImage(kind)) this.map.addImage(kind, image, { pixelRatio: 2 });
      })
    );
  }
}
