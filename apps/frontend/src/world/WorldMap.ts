import { GeoJSONSource, Map as MapLibreMap, PointLike, setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Feature, FeatureCollection } from "geojson";
import { prefersReducedMotion } from "../lib/math";
import { WorldEvent } from "../lib/types";
import { eventColor, importance, KINDS, magnitudeText } from "../lib/worldEvents";
import { EMPTY, mapStyle } from "./mapStyle";
import { nightSide } from "./night";

setWorkerUrl(workerUrl);

const DAY = 86_400_000;
const NIGHT_REFRESH = 60_000;
const TAP_TOLERANCE = 14;

export type LayerId = "night" | "plates" | "tracks";
export type Projection = "globe" | "mercator";

export interface Padding {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

const LAYERS: Record<LayerId, string[]> = {
  night: ["night"],
  plates: ["plates"],
  tracks: ["track-line", "track-point"]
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
  private ready = false;
  private events: WorldEvent[] = [];
  private selected?: WorldEvent;
  private visible: Record<LayerId, boolean> = { night: true, plates: false, tracks: true };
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
    this.nightTimer = window.setInterval(() => this.source("night")?.setData(nightSide()), NIGHT_REFRESH);
  }

  destroy(): void {
    clearInterval(this.nightTimer);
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
    LAYERS[layer].forEach((id) => this.map.setLayoutProperty(id, "visibility", visible ? "visible" : "none"));
  }

  setEvents(events: WorldEvent[], selected?: WorldEvent): void {
    this.events = events;
    this.selected = selected;
    this.paint();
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
    this.map.flyTo({
      center: [event.longitude, event.latitude],
      zoom: Math.max(Math.min(this.map.getZoom(), 9), event.kind === "storm" ? 3.2 : 4.6),
      padding,
      duration: prefersReducedMotion() ? 0 : 1800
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
      .queryRenderedFeatures(box, { layers: ["quakes", "icons"] })
      .sort((a, b) => Number(b.properties.importance) - Number(a.properties.importance));
    return best && String(best.properties.id);
  }

  private paint(): void {
    if (!this.ready) return;
    const now = Date.now();
    // O mais importante por último, para ficar por cima.
    const features = [...this.events].reverse().map((event) =>
      point(event, {
        id: event.id,
        kind: event.kind,
        magnitude: event.magnitude ?? 0,
        label: event.kind === "quake" ? magnitudeText(event.magnitude) : event.title,
        color: eventColor(event),
        importance: importance(event),
        recent: now - Date.parse(event.time) < DAY
      })
    );
    this.source("events")?.setData(collection(features));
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
      this.selected ? collection([point(this.selected, { magnitude: this.selected.magnitude ?? 5.5 })]) : EMPTY
    );
  }

  private async addIcons(): Promise<void> {
    await Promise.all(
      (["storm", "volcano", "fire"] as const).map(async (kind) => {
        const { color, symbol } = KINDS[kind];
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
