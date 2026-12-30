import { addProtocol, GeoJSONSource, ImageSource, Map as MapLibreMap, MapLayerMouseEvent, MapLayerTouchEvent, MapMouseEvent, MapTouchEvent, PointLike, setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Feature, FeatureCollection, Point } from "geojson";
import { prefersReducedMotion } from "../lib/math";
import { Camera } from "../lib/cameras";
import { Bolt } from "../lib/lightning";
import { RadioStation } from "../lib/radios";
import { Film } from "../lib/film";
import { DisasterShape, moveOutline } from "../lib/shapes";
import { bearing, degreesBetween, Place, travel } from "../lib/sphere";
import { nextLap, stationAt } from "../lib/station";
import { CraftId, Orbits } from "../lib/space";
import { AlertLevel, Aurora, SkySnapshot, StationPoint, WorldEvent } from "../lib/types";
import { groupEvents, isStrong } from "../lib/grouping";
import { Beach, seaColor, seaTile } from "../lib/sea";
import { slowDegrees, wavefronts } from "../lib/waves";
import { WindField } from "../lib/wind";
import { QUAKE_LINGER } from "../lib/history";
import { ALERT_COLORS, eventColor, importance, isActive, KINDS, magnitudeText, quakeColor } from "../lib/worldEvents";
import { auroraImage, MAX_LATITUDE } from "./aurora";
import { ALERT_OPACITY, EMPTY, mapStyle } from "./mapStyle";
import { Earth, Tone } from "./Earth";
import { Overlay, Pulse } from "./Overlay";

setWorkerUrl(workerUrl);
// O mar da NASA chega com outras cores: cada bloco passa por aqui antes de ir para o mapa.
addProtocol("sea", async ({ url }, { signal }) => ({ data: await seaTile(url, signal) }));

const DAY = 86_400_000;
const NIGHT_REFRESH = 60_000;
const STATION_REFRESH = 1000;
const TAP_TOLERANCE = 14;
/** As câmeras do mundo inteiro são pedidas em blocos do mapa, a partir deste zoom. */
const CAMERA_ZOOM = 4;
const MAX_TILES = 16;

/** Escolher a estação funciona como escolher um evento, com este nome. */
export const STATION_ID = "station";

export type LayerId = "night" | "cities" | "aurora" | "station" | "plates" | "tracks";
export type Projection = "globe" | "mercator";

/** Um lugar qualquer que a pessoa tocou. */
export interface TappedPlace extends Place {
  water: boolean;
}

export interface Padding {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

const LAYERS: Record<Exclude<LayerId, "night" | "cities">, string[]> = {
  aurora: ["aurora"],
  station: ["station", "station-path"],
  plates: ["plates"],
  tracks: ["track-line", "track-point"]
};

/** Dois painéis solares e o corpo da estação. */
export const STATION = {
  color: "#8b63ea",
  symbol:
    '<path d="M3 6h5v12H3zM16 6h5v12h-5zM3 12h5M16 12h5M8 12h8M10 9h4v6h-4z" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/>'
};

/** As outras naves que andam no globo, em Espaço. */
export const CRAFTS: Record<CraftId, { color: string; symbol: string; label: string }> = {
  tiangong: {
    color: "#c98a12",
    label: "Estação da China",
    symbol: '<path d="M12 4v16M7 12h10M9.5 9.5h5v5h-5zM3 9.5h4v5H3zM17 9.5h4v5h-4z" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>'
  },
  hubble: {
    color: "#3f6fd6",
    label: "Hubble",
    symbol: '<path d="M9 5h6v13H9zM9 5l6-2v2M4 8h3v8H4zM17 8h3v8h-3zM7 12h2M15 12h2M9 14h6" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>'
  }
};

export const CAMERA = {
  color: "#24c9a0",
  symbol:
    '<path d="M3 8.5A1.5 1.5 0 0 1 4.5 7H13a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 13 17H4.5A1.5 1.5 0 0 1 3 15.5zM14.5 11l6-3v8l-6-3z" fill="#fff"/>'
};

export const TV = {
  color: "#5a8cff",
  symbol:
    '<path d="M4 8h16v10H4zM8.5 3.5L12 8l3.5-4.5M8 21h8" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
};

const drawn = (path: string) => `<path d="${path}" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
const CLINK = drawn("M7 4l1 7a3 3 0 0 0 5 0V4zM10 14v5M7 20h6M17 5l1 1M19 9h2M16 12l3 2");

/** Os pontos que não são eventos, câmeras nem canais. */
export const POINTS = {
  buoy: { color: "#0b6f9c", symbol: drawn("M9 13l1.5-8h3L15 13M7 13h10l-1.5 4h-7zM3 20c2 0 2-1.5 4-1.5S9 20 12 20s2-1.5 5-1.5S19 20 21 20") },
  ground: { color: "#4d6a3f", symbol: drawn("M3 12h4l2-4 3 9 2.5-7 1.5 2H21") },
  shaking: { color: "#d8402f", symbol: drawn("M3 12h3l2-7 4 15 3-12 2 4h4") },
  person: { color: "#e07a12", symbol: '<circle cx="12" cy="8" r="4" fill="#fff"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0z" fill="#fff"/>' },
  meteor: { color: "#6a3fd0", symbol: `<circle cx="8.5" cy="15.5" r="4.5" fill="#fff"/>${drawn("M13 10l7-7M15.5 14l4-4M10 8.5l4-4")}` },
  party: { color: "#c9820a", symbol: CLINK },
  rocket: { color: "#e2572b", symbol: `${drawn("M12 3c3 2.5 4 6 4 9.5V16H8v-3.5C8 9 9 5.5 12 3zM8 12l-3 4v2h3M16 12l3 4v2h-3M12 18.5V21")}<circle cx="12" cy="9.5" r="1.5" fill="#fff"/>` },
  antenna: { color: "#2f7fb8", symbol: drawn("M4.5 9.5a8 8 0 0 0 10 10zM9.5 14.5L14 10M13 5a6 6 0 0 1 6 6M13.5 9.5h.1M8 18l-2 3h7") },
  waiting: { color: "#59658c", symbol: drawn("M12 7v5l3.5 2M12 3.5a8.5 8.5 0 1 0 .01 0") },
  wet: { color: "#1f78d1", symbol: '<path d="M12 3.5s6.5 7 6.5 11.2a6.5 6.5 0 0 1-13 0C5.5 10.5 12 3.5 12 3.5z" fill="#fff"/>' },
  dry: { color: "#d99400", symbol: `<circle cx="12" cy="12" r="4.5" fill="#fff"/>${drawn("M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.5 5.5l1.3 1.3M17.2 17.2l1.3 1.3M18.5 5.5l-1.3 1.3M6.8 17.2l-1.3 1.3")}` }
};
export type PointKind = keyof typeof POINTS;

const closed = (ring: Array<[number, number]>) => [...ring, ring[0]!];
const collection = (features: Feature[]): FeatureCollection => ({ type: "FeatureCollection", features });
const point = (event: WorldEvent, properties: Record<string, unknown>): Feature => ({
  type: "Feature",
  properties,
  geometry: { type: "Point", coordinates: [event.longitude, event.latitude] }
});

const STRIKE = 450;
const CLUSTER = "cluster:";
const boltPoint = ({ longitude, latitude }: Bolt, properties: Record<string, unknown>): Feature => ({
  type: "Feature",
  properties,
  geometry: { type: "Point", coordinates: [longitude, latitude] }
});
/** Câmeras e canais são milhares: de longe, só pontos de luz. O resto já nasce com ícone. */
const cameraPoint = ({ id, title, icon, longitude, latitude }: Camera): Feature => ({
  type: "Feature",
  properties: {
    id,
    label: title,
    importance: 1,
    fade: 1,
    ...(!icon || icon === "tv" ? { dot: icon ? TV.color : CAMERA.color, icon: icon ?? "camera" } : { orb: icon, size: ORB_SIZES[icon] ?? 0.72 })
  },
  geometry: { type: "Point", coordinates: [longitude, latitude] }
});
const ORB_SIZES: Record<string, number> = { waiting: 0.55, wet: 0.55, dry: 0.55, party: 0.8 };

/** Raio do ícone na tela, em pixels, com tamanho 1. */
const ORB = 15;
const GLOW = 48;
/** Até esta distância, em pixels, os eventos vizinhos viram um só. */
const CROWD = 25;
/** Mais perto que isto ninguém se junta, e todo evento ganha ícone. */
const CLOSE_ZOOM = 2.6;
const HOME: [number, number] = [-50, -12];
const spinning = new Image();
spinning.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 24 24">${KINDS.storm.symbol}</svg>`)}`;

/** O mapa aumenta o globo perto dos polos com o mesmo zoom: isto desconta o aumento. */
const polarZoom = (latitude: number) => Math.log2(Math.max(0.1, Math.cos((latitude * Math.PI) / 180)));

/** Tudo que conversa com o MapLibre. O React só diz o que mostrar. */
export class WorldMap {
  private readonly map: MapLibreMap;
  private readonly earth = new Earth();
  private readonly overlay: Overlay;
  private readonly nightTimer: number;
  private readonly stationTimer: number;
  private aurora?: Aurora;
  private station: StationPoint[] = [];
  private crafts?: Orbits;
  /** De quem é a linha da próxima volta. */
  private followed: CraftId | typeof STATION_ID = STATION_ID;
  private film?: Film;
  private filmFrame = 0;
  private filmPainted = false;
  private ready = false;
  private events: WorldEvent[] = [];
  private selected?: WorldEvent;
  private shape?: { outline: DisasterShape["outline"]; color: string; at: Place };
  /** Durante as ondas de um terremoto, só ele e a cidade ficam no mapa. */
  private rippling = false;
  private cameras?: Camera[];
  private camera?: Camera;
  /** Pontos que se juntam aos eventos, sem tomar o lugar deles. */
  private extras: Camera[] = [];
  private radios?: RadioStation[];
  private playing?: string;
  private lightning = false;
  private strikeTimer?: number;
  private visible: Record<LayerId, boolean> = { night: true, cities: true, aurora: true, station: true, plates: false, tracks: true };
  private platesLoaded = false;
  private place?: Place;
  /** O momento mostrado ao voltar no tempo. */
  private at?: number;
  private wind = false;
  private beaches: Beach[] = [];
  /** O zoom, como no equador, em que os amontoados foram calculados. */
  private groupedAt = 0;

  constructor(
    container: HTMLElement,
    projection: Projection,
    handlers: { onReady: () => void; onPick: (id: string) => void; onTap: () => void; /** `away`: a pessoa chegou perto de algum lugar. */ onMove: (tiles: string, away: boolean) => void; onDrop: (place: Place) => void; onPlace: (place: TappedPlace) => void }
  ) {
    this.map = new MapLibreMap({
      container,
      style: mapStyle(projection),
      center: HOME,
      zoom: 1,
      minZoom: 0.3,
      // Mais que isto não se vê, e cada quadro custaria mais que o dobro em alguns celulares.
      pixelRatio: Math.min(devicePixelRatio, 2),
      maxZoom: 18,
      maxPitch: 60,
      attributionControl: false,
      locale: { "Map.Title": "Mapa dos eventos" }
    });

    // Falha em um bloco do mapa não derruba o resto: ele tenta de novo ao mover.
    this.map.on("error", (event) => console.warn("Mapa:", event.error?.message));
    // De novo a cada estilo: o celular pode tomar a memória de vídeo de um app parado, e o mapa se refaz sem as camadas próprias.
    this.map.on("style.load", () => {
      this.map.addLayer(this.earth.ground, "states");
      this.map.addLayer(this.earth.air, "states");
    });
    this.overlay = new Overlay(this.map, this.earth.projector);
    this.map.once("style.load", () => {
      void this.addIcons().then(() => {
        this.ready = true;
        this.paint();
        this.paintSky();
        this.paintShape();
        this.paintFilm();
        (Object.keys(this.visible) as LayerId[]).forEach((layer) => this.setLayer(layer, this.visible[layer]));
        handlers.onReady();
      });
    });
    this.letShapeMove(handlers.onDrop);
    this.map.on("click", (event) => {
      handlers.onTap();
      const id = this.hit(event.point.x, event.point.y);
      if (id?.startsWith(CLUSTER)) return this.openCluster(id.slice(CLUSTER.length));
      // A câmera aberta de dentro de um evento já está na ficha.
      if (id && (this.cameras || id !== this.camera?.id)) return handlers.onPick(id);
      const place = event.lngLat.wrap();
      const back = this.map.project(place);
      // No céu em volta do globo, o mapa responde com o ponto mais próximo da borda.
      if (id || !this.ready || Math.hypot(back.x - event.point.x, back.y - event.point.y) > 4) return;
      const water = this.map.queryRenderedFeatures(event.point, { layers: ["water"] }).length > 0;
      handlers.onPlace({ latitude: place.lat, longitude: place.lng, water });
    });
    this.map.on("moveend", () => handlers.onMove(this.tiles(), this.flatZoom() > 3));
    this.map.on("zoom", () => {
      if (Math.abs(this.flatZoom() - this.groupedAt) > 0.18 && !this.cameras && !this.radios) this.paint();
    });
    this.map.on("mousemove", (event) => {
      this.map.getCanvas().style.cursor = this.hit(event.point.x, event.point.y) ? "pointer" : "";
    });
    this.nightTimer = window.setInterval(() => {
      if (!container.offsetParent) return;
      this.map.triggerRepaint();
      this.paintSky();
    }, NIGHT_REFRESH);
    this.stationTimer = window.setInterval(() => {
      if (this.visible.station && container.offsetParent) this.paintStation();
    }, STATION_REFRESH);
  }

  destroy(): void {
    clearInterval(this.nightTimer);
    clearInterval(this.stationTimer);
    clearTimeout(this.strikeTimer);
    this.overlay.remove();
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
    if (layer === "night" || layer === "cities") {
      // Ao voltar no tempo, a noite de agora não diz nada.
      this.earth[layer] = visible && !(layer === "night" && this.at !== undefined);
      this.map.triggerRepaint();
      return;
    }
    if (!this.ready) return;
    if (layer === "plates" && visible && !this.platesLoaded) {
      this.platesLoaded = true;
      this.source("plates")?.setData("/plates.json");
    }
    const alone = this.rippling || this.shape || this.radios || this.lightning || this.wind || this.at !== undefined;
    const shown = visible && !((layer === "station" || layer === "aurora") && alone);
    LAYERS[layer].forEach((id) => this.map.getLayer(id) && this.map.setLayoutProperty(id, "visibility", shown ? "visible" : "none"));
  }

  /** Com `at`, os eventos são de um momento do passado. */
  setEvents(events: WorldEvent[], selected?: WorldEvent, at?: number): void {
    this.events = events;
    this.selected = selected;
    const moved = (this.at === undefined) !== (at === undefined);
    this.at = at;
    if (moved) this.refreshSky();
    this.paint();
  }

  /** Marca o lugar que a pessoa tocou. */
  setPlace(place?: Place): void {
    if (place === this.place) return;
    this.place = place;
    this.paint();
  }

  setWind(field?: WindField): void {
    this.wind = field !== undefined;
    this.overlay.setWind(field);
    this.refreshSky();
  }

  /** O que combina com a camada escolhida: a Terra escurece para a chuva, o mar ou os raios aparecerem. */
  setTone(tone: Tone): void {
    this.earth.tone = tone;
    this.map.triggerRepaint();
  }

  /** Adianta ou atrasa o sol, em milissegundos. */
  setShift(shift: number): void {
    this.earth.shift = shift;
    this.map.triggerRepaint();
  }

  setSpot(place?: Place): void {
    this.overlay.setSpot(place);
  }

  setBeaches(beaches: Beach[]): void {
    if (beaches.length === 0 && this.beaches.length === 0) return;
    this.beaches = beaches;
    this.paint();
  }

  private refreshSky(): void {
    (["night", "station", "aurora"] as const).forEach((layer) => this.setLayer(layer, this.visible[layer]));
  }

  /** Com uma lista, o mapa mostra câmeras no lugar dos eventos. Só com a escolhida, ela se junta a eles. */
  setCameras(cameras?: Camera[], selected?: Camera): void {
    this.cameras = cameras;
    this.camera = selected;
    this.paint();
  }

  setExtras(extras: Camera[]): void {
    if (extras.length === 0 && this.extras.length === 0) return;
    this.extras = extras;
    this.paint();
  }

  /** Com uma lista, o mapa mostra as rádios no lugar dos eventos. */
  setRadios(radios?: RadioStation[], playing?: string): void {
    const listed = this.radios !== radios;
    if (!listed && this.playing === playing) return;
    this.radios = radios;
    this.playing = playing;
    if (!listed) return this.paintRadios();
    this.setLayer("station", this.visible.station);
    this.setLayer("aurora", this.visible.aurora);
    this.paint();
  }

  /** Os raios dos últimos minutos. Sem nada, some com eles. */
  setBolts(bolts?: Bolt[], now = 0): void {
    if (!this.ready) return;
    this.source("bolts")?.setData(collection((bolts ?? []).map((bolt) => boltPoint(bolt, { age: (now - bolt.time) / 60_000 }))));
    if (!bolts) this.source("strikes")?.setData(EMPTY);
    if (this.lightning === Boolean(bolts)) return;
    this.lightning = Boolean(bolts);
    this.setLayer("station", this.visible.station);
    this.setLayer("aurora", this.visible.aurora);
  }

  /** Pisca os raios que acabaram de cair. Devolve o quão perto do meio da tela caiu o mais central, de 0 (fora) a 1. */
  strike(bolts: Bolt[]): number {
    if (!this.ready || bolts.length === 0) return 0;
    this.source("strikes")?.setData(collection(bolts.map((bolt) => boltPoint(bolt, {}))));
    clearTimeout(this.strikeTimer);
    this.strikeTimer = window.setTimeout(() => this.source("strikes")?.setData(EMPTY), STRIKE);
    // Com o globo inteiro na tela há raio o tempo todo: o trovão fica para quando se chega perto.
    if (this.map.getZoom() < 3.5) return 0;
    const { clientWidth, clientHeight } = this.map.getContainer();
    const reach = Math.hypot(clientWidth, clientHeight) / 2;
    return Math.max(
      ...bolts.map(({ longitude, latitude }) => {
        const { x, y } = this.map.project([longitude, latitude]);
        if (x < 0 || y < 0 || x > clientWidth || y > clientHeight) return 0;
        return 1 - Math.hypot(x - clientWidth / 2, y - clientHeight / 2) / reach;
      })
    );
  }

  private paintRadios(): void {
    if (!this.ready) return;
    this.source("radios")?.setData(
      collection(
        (this.radios ?? []).map(({ id, name, longitude, latitude }) => ({
          type: "Feature",
          properties: { id, label: name, on: id === this.playing },
          geometry: { type: "Point", coordinates: [longitude, latitude] }
        }))
      )
    );
    if (!this.radios) return;
    const on = this.radios.find(({ id }) => id === this.playing);
    this.overlay.setPulses(on ? [{ longitude: on.longitude, latitude: on.latitude, color: "#ffffff", size: 7, reach: 28 }] : []);
  }

  /** Blocos do mapa que estão na tela, como "4/5/8,4/6/8". De longe, vem vazio. */
  private tiles(): string {
    const bounds = this.map.getBounds();
    const west = Math.max(-180, bounds.getWest());
    const east = Math.min(180, bounds.getEast());
    const row = (latitude: number, size: number) => {
      const y = Math.asinh(Math.tan((Math.max(-85, Math.min(85, latitude)) * Math.PI) / 180)) / Math.PI;
      return Math.min(size - 1, Math.floor(((1 - y) / 2) * size));
    };
    for (let z = Math.min(16, Math.floor(this.map.getZoom())); z >= CAMERA_ZOOM; z--) {
      const size = 2 ** z;
      const column = (longitude: number) => Math.min(size - 1, Math.floor(((longitude + 180) / 360) * size));
      const [left, right, top, bottom] = [column(west), column(east), row(bounds.getNorth(), size), row(bounds.getSouth(), size)];
      if ((right - left + 1) * (bottom - top + 1) > MAX_TILES) continue;
      const tiles: string[] = [];
      for (let x = left; x <= right; x++) for (let y = top; y <= bottom; y++) tiles.push(`${z}/${x}/${y}`);
      return tiles.join();
    }
    return "";
  }

  /** As ondas de um terremoto alguns minutos depois dele, a caminho de uma cidade. Sem nada, some com elas. */
  setWaves(waves?: { quake: Place; minutes: number; city: Place & { name: string } }): void {
    if (!this.ready) return;
    const { fast, slow } = waves ? wavefronts(waves.quake, waves.minutes) : {};
    const line = (wave: string, coordinates?: Array<[number, number]>): Feature[] =>
      coordinates ? [{ type: "Feature", properties: { wave }, geometry: { type: "LineString", coordinates } }] : [];
    const city: Feature[] = waves
      ? [{ type: "Feature", properties: { label: waves.city.name }, geometry: { type: "Point", coordinates: [waves.city.longitude, waves.city.latitude] } }]
      : [];
    this.source("waves")?.setData(collection([...line("fast", fast), ...line("slow", slow), ...city]));
    if (this.rippling === Boolean(waves)) return;
    this.rippling = Boolean(waves);
    this.setLayer("station", this.visible.station);
    this.setLayer("aurora", this.visible.aurora);
    this.paint();
  }

  /** O globo inteiro, virado para onde a onda mais forte está no caminho até a cidade. */
  followWave(quake: Place, minutes: number, city: Place, padding: Padding, jump: boolean): void {
    const along = Math.min(slowDegrees(minutes), degreesBetween(quake, city));
    const center = travel(quake, bearing(quake, city), along);
    const camera = { center, zoom: this.globeZoom(padding) + polarZoom(center[1]), bearing: 0, pitch: 0, padding };
    if (jump) this.map.jumpTo(camera);
    else this.map.flyTo({ ...camera, duration: prefersReducedMotion() ? 0 : 1800 });
  }

  /** Um desastre real desenhado em outro lugar, no tamanho verdadeiro. */
  setShape(shape?: DisasterShape, at?: Place): void {
    this.shape = shape && at && { outline: shape.outline, color: KINDS[shape.kind].color, at };
    this.setLayer("station", this.visible.station);
    this.paintShape();
  }

  /** Deixa o contorno inteiro à vista. */
  flyToShape(shape: DisasterShape, at: Place, padding: Padding): void {
    const { center, zoom } = this.framing(moveOutline(shape.outline, at), padding, 11);
    this.map.flyTo({ center, zoom: zoom - 0.5, padding, duration: prefersReducedMotion() ? 0 : 1800 });
  }

  private paintShape(): void {
    if (!this.ready) return;
    const { shape } = this;
    this.source("shape")?.setData(
      shape
        ? collection([{ type: "Feature", properties: { color: shape.color }, geometry: { type: "Polygon", coordinates: [closed(moveOutline(shape.outline, shape.at))] } }])
        : EMPTY
    );
  }

  /** Arrastar a mancha com o dedo ou o mouse, sem mover o mapa junto. */
  private letShapeMove(onDrop: (place: Place) => void): void {
    const start = (event: MapLayerMouseEvent | MapLayerTouchEvent) => {
      const { shape } = this;
      if (!shape || ("points" in event && event.points.length > 1)) return;
      event.preventDefault();
      const grab = { x: event.lngLat.lng - shape.at.longitude, y: event.lngLat.lat - shape.at.latitude };
      const move = ({ lngLat }: MapMouseEvent | MapTouchEvent) => {
        shape.at = { longitude: lngLat.lng - grab.x, latitude: Math.max(-80, Math.min(80, lngLat.lat - grab.y)) };
        this.paintShape();
      };
      const end = () => {
        this.map.off("mousemove", move);
        this.map.off("touchmove", move);
        onDrop(shape.at);
      };
      this.map.on("mousemove", move);
      this.map.on("touchmove", move);
      // Na janela toda: soltar fora do mapa também conta.
      addEventListener("points" in event ? "touchend" : "mouseup", end, { once: true });
    };
    this.map.on("mousedown", "shape-fill", start);
    this.map.on("touchstart", "shape-fill", start);
  }

  setSky(sky: SkySnapshot): void {
    this.aurora = sky.aurora ?? undefined;
    this.station = sky.station;
    this.paintSky();
  }

  /** Radar ou satélite: um de cada vez. */
  setFilm(film?: Film): void {
    if (film === this.film) return;
    this.removeFilm();
    this.film = film;
    this.filmFrame = (film?.frames.length ?? 1) - 1;
    // No meio de um voo, cada parada baixaria imagens à toa.
    if (this.ready && this.map.isMoving()) void this.map.once("moveend").then(() => this.paintFilm());
    else this.paintFilm();
    if (!this.ready) return;
    // As áreas coloridas dos avisos esconderiam as imagens: fica só o contorno delas.
    this.map.setPaintProperty("alert-fill", "fill-opacity", film ? 0 : ALERT_OPACITY);
  }

  showFrame(index: number): void {
    this.filmFrame = index;
    if (!this.film || !this.ready || !this.filmPainted) return;
    const { frames, opacity } = this.film;
    this.addFrame(index);
    frames.forEach((_, i) => {
      // A anterior continua por baixo: enquanto a nova surge, não aparece um buraco. A chuva é transparente e só troca.
      const under = this.film?.solid && i === index - 1;
      if (this.map.getLayer(`film-${i}`)) this.map.setPaintProperty(`film-${i}`, "raster-opacity", i === index || under ? opacity : 0);
    });
  }

  /** Baixa todas as imagens antes de começar o filme, para ele não piscar. */
  async preloadFilm(): Promise<void> {
    // O filme só entra no mapa quando o globo termina de virar.
    for (let i = 0; i < 40 && !this.filmPainted; i++) await new Promise((resolve) => setTimeout(resolve, 150));
    if (!this.film || !this.ready || !this.filmPainted) return;
    this.film.frames.forEach((_, index) => this.addFrame(index));
    await Promise.race([this.map.once("idle"), new Promise((resolve) => setTimeout(resolve, 12_000))]);
  }

  /** Foto do pedaço do mapa que não está coberto por painéis. */
  async picture(padding: Padding): Promise<HTMLCanvasElement> {
    const canvas = this.map.getCanvas();
    const { clientWidth, clientHeight } = this.map.getContainer();
    const scale = canvas.width / clientWidth;
    const width = clientWidth - padding.left - padding.right;
    const height = clientHeight - padding.top - padding.bottom;
    const copy = document.createElement("canvas");
    copy.width = width * scale;
    copy.height = height * scale;
    // O conteúdo do mapa só pode ser lido no mesmo instante em que é desenhado.
    const drawn = this.map.once("render").then(() => {
      const context = copy.getContext("2d")!;
      context.drawImage(canvas, padding.left * scale, padding.top * scale, copy.width, copy.height, 0, 0, copy.width, copy.height);
      this.overlay.copyTo(context, padding.left, padding.top, width, height);
    });
    this.map.triggerRepaint();
    await drawn;
    return copy;
  }

  flyToPlace(longitude: number, latitude: number, padding: Padding, zoom = 4.6): void {
    this.map.flyTo({ center: [longitude, latitude], zoom, padding, duration: prefersReducedMotion() ? 0 : 1800 });
  }

  /** Traz o lugar tocado para a parte livre da tela, chegando só um pouco mais perto. */
  flyToTapped({ longitude, latitude }: Place, padding: Padding): void {
    const near = Math.max(this.map.getZoom(), 2.2 + polarZoom(latitude));
    this.map.flyTo({ center: [longitude, latitude], zoom: near, padding, duration: prefersReducedMotion() ? 0 : 1200 });
  }

  /** O globo inteiro, com este lado para a frente. Com `closer`, algumas vezes maior. */
  turnTo({ longitude, latitude }: Place, padding: Padding, closer = 1): void {
    const tilt = Math.max(-60, Math.min(60, latitude));
    this.flyToPlace(longitude, tilt, padding, this.globeZoom(padding) + polarZoom(tilt) + Math.log2(closer));
  }

  /** O zoom que dá este tamanho de globo no equador. */
  private flatZoom(): number {
    return this.map.getZoom() - polarZoom(this.map.getCenter().lat);
  }

  private openCluster(id: string): void {
    const lead = this.events.find((event) => event.id === id);
    if (!lead) return;
    this.map.flyTo({ center: [lead.longitude, lead.latitude], zoom: Math.max(CLOSE_ZOOM + 0.2, this.flatZoom() + 1) + polarZoom(lead.latitude), duration: prefersReducedMotion() ? 0 : 1100 });
  }

  flyToCamera({ longitude, latitude }: Camera, padding: Padding): void {
    this.flyToPlace(longitude, latitude, padding, Math.min(Math.max(this.map.getZoom(), 9), 14));
  }

  /** Em Espaço, mais naves andam junto com a Estação. */
  setCrafts(crafts?: Orbits, followed?: string): void {
    this.crafts = crafts;
    this.followed = followed === "tiangong" || followed === "hubble" ? followed : STATION_ID;
    this.paintStation();
    this.paintLap();
  }

  private trackOf(id: string): StationPoint[] {
    return (id === STATION_ID ? this.station : this.crafts?.[id as CraftId]) ?? [];
  }

  flyToStation(padding: Padding, id: string = STATION_ID): void {
    const point = stationAt(this.trackOf(id), Date.now());
    if (!point) return;
    this.map.flyTo({
      center: [point.longitude, point.latitude],
      zoom: Math.min(Math.max(this.map.getZoom(), 2.2), 4),
      padding,
      duration: prefersReducedMotion() ? 0 : 1800
    });
  }

  home(padding: Padding): void {
    this.map.flyTo({
      center: HOME,
      zoom: this.globeZoom(padding) + polarZoom(HOME[1]),
      bearing: 0,
      pitch: 0,
      padding,
      duration: prefersReducedMotion() ? 0 : 1400
    });
  }

  /** O zoom em que o globo inteiro cabe na parte livre da tela. */
  private globeZoom(padding: Padding): number {
    const { clientWidth, clientHeight } = this.map.getContainer();
    const width = clientWidth - padding.left - padding.right;
    const height = clientHeight - padding.top - padding.bottom;
    return Math.log2((Math.max(120, Math.min(width, height)) * 0.94 * Math.PI) / 512);
  }

  /** `zoom` vale como no equador, para o globo ficar do mesmo tamanho em qualquer latitude. Sem ele, aproxima até o evento ou mantém a distância em que a pessoa já está. */
  flyTo(event: WorldEvent, padding: Padding, zoom?: number): void {
    const duration = prefersReducedMotion() ? 0 : 1800;
    if (event.area) {
      this.map.flyTo({ ...this.framing(event.area.flat(2), padding), padding, duration });
      return;
    }
    this.map.flyTo({
      center: [event.longitude, event.latitude],
      zoom: zoom !== undefined ? zoom + polarZoom(event.latitude) : Math.max(Math.min(this.map.getZoom(), 9), event.kind === "storm" || event.kind === "drought" ? 3.2 : 4.6),
      padding,
      duration
    });
  }

  /** Conta própria: o `cameraForBounds` soma a folga do voo anterior e desiste em tela pequena. */
  private framing(points: number[][], padding: Padding, closest = 7): { center: [number, number]; zoom: number } {
    const longitudes = points.map(([x]) => x!);
    const latitudes = points.map(([, y]) => y!);
    const [west, east] = [Math.min(...longitudes), Math.max(...longitudes)];
    const [south, north] = [Math.min(...latitudes), Math.max(...latitudes)];
    const center: [number, number] = [(west + east) / 2, (south + north) / 2];
    const { clientWidth, clientHeight } = this.map.getContainer();
    const width = Math.max(120, clientWidth - padding.left - padding.right - 32);
    const height = Math.max(120, clientHeight - padding.top - padding.bottom - 32);
    // No globo, um grau de latitude tem sempre o mesmo tamanho; só a largura encolhe perto dos polos.
    const pixelsPerDegree = Math.min(width / ((east - west) * Math.cos((center[1] * Math.PI) / 180)), height / (north - south));
    return { center, zoom: Math.min(closest, Math.log2((pixelsPerDegree * 360) / 512) + polarZoom(center[1])) };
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
    const layers = this.radios ? ["radio-dots", "radio-halo", "radio-on"] : ["station", "orbs", "glow", "cluster", "camera-halo", "camera-dots", "camera-icons", "tags"];
    const far = ({ geometry, properties }: Feature) => {
      const at = this.map.project((geometry as Point).coordinates as [number, number]);
      // Entre dois encostados, o ícone ganha do ponto.
      return Math.hypot(at.x - x, at.y - y) - (properties?.orb || properties?.count ? 6 : 0);
    };
    const [best] = this.map
      .queryRenderedFeatures(box, { layers })
      .map((feature) => ({ feature, away: far(feature) }))
      .sort((a, b) => a.away - b.away || Number(b.feature.properties.importance) - Number(a.feature.properties.importance));
    // Os avisos cobrem estados inteiros: tocar neles abre o lugar, e a ficha diz qual aviso vale ali.
    return best && best.away < 26 ? String(best.feature.properties.id) : undefined;
  }

  private paint(): void {
    if (!this.ready) return;
    this.paintRadios();
    if (this.radios) return ["events", "alerts", "tracks", "selected"].forEach((id) => this.source(id)?.setData(EMPTY));
    if (this.cameras) return this.paintCameras(this.cameras);
    const now = this.at ?? Date.now();
    const painted = this.rippling ? this.events.filter(({ id }) => id === this.selected?.id) : this.events;
    const zoom = this.flatZoom();
    this.groupedAt = zoom;
    const near = zoom > CLOSE_ZOOM;
    // Mais longe que isto, um ponto cobre o vizinho.
    const reach = near || this.at !== undefined ? 0 : (CROWD * 360) / (512 * 2 ** zoom);
    const groups = reach > 0 ? groupEvents(painted, reach, this.selected?.id) : painted.map((lead) => ({ lead, items: [lead] }));
    const pulses: Pulse[] = [];
    const features = groups.map(({ lead: event, items }) => {
      const color = eventColor(event);
      const common = { id: event.id, importance: importance(event), color, fade: 1 };
      if (items.length > 1) {
        const radius = 11 + Math.min(6, items.length / 5);
        return point(event, { ...common, id: `${CLUSTER}${event.id}`, count: items.length, radius, glow: this.glow(color), size: (radius * 4.6) / GLOW });
      }
      const chosen = event.id === this.selected?.id;
      const recent = event.kind === "quake" && now - Date.parse(event.time) < DAY;
      const magnitude = event.magnitude ?? 0;
      if (chosen || isStrong(event) || (near && this.at === undefined)) {
        if (chosen || isStrong(event)) pulses.push({ longitude: event.longitude, latitude: event.latitude, color, size: chosen ? 19 : ORB, reach: 22, spinning: event.kind === "storm" ? spinning : undefined });
        return point(event, {
          ...common,
          importance: common.importance + (chosen ? 40 : 10),
          orb: event.kind === "quake" ? `quake-${color}` : event.kind === "alert" ? `alert-${event.level ?? 1}` : event.kind,
          size: chosen ? 19 / ORB : 1,
          label: event.kind === "quake" ? "" : event.kind === "flood" || event.kind === "drought" ? `${event.title}: ${event.place ?? ""}` : event.title,
          ...(event.kind === "quake" ? { magnitude: magnitudeText(magnitude) } : {}),
          fade: this.fade(event, now)
        });
      }
      if (recent && this.at === undefined) pulses.push({ longitude: event.longitude, latitude: event.latitude, color, size: 3, reach: (magnitude - 2) * 6 });
      return point(event, { ...common, glow: this.glow(color), size: (event.kind === "quake" ? 15 + (magnitude - 4) * 9 : 26) / GLOW, fade: this.fade(event, now) });
    });
    this.overlay.setPulses(pulses);
    // Uma câmera aberta a partir de um evento aparece junto com ele.
    if (this.camera) features.push(cameraPoint(this.camera));
    features.push(...this.extras.map(cameraPoint));
    features.push(
      ...this.beaches.map(({ name, celsius, longitude, latitude }, index): Feature => ({
        type: "Feature",
        properties: { id: `beach-${name}`, importance: -index, label: `${Math.round(celsius)}°`, tag: this.tag(seaColor(celsius)) },
        geometry: { type: "Point", coordinates: [longitude, latitude] }
      }))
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
              strong: event.level === 3,
              selected: event.id === this.selected?.id
            },
            geometry: { type: "MultiPolygon", coordinates: event.area! }
          }))
      )
    );
    this.source("tracks")?.setData(
      collection(
        painted.flatMap(({ track }): Feature[] =>
          track && track.length > 1
            ? [
                { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: track } },
                ...track.map((coordinates): Feature => ({ type: "Feature", properties: {}, geometry: { type: "Point", coordinates } }))
              ]
            : []
        )
      )
    );
    const chosen = this.place && !this.selected ? this.place : undefined;
    this.source("selected")?.setData(
      chosen ? collection([{ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [chosen.longitude, chosen.latitude] } }]) : EMPTY
    );
  }

  /** Ao voltar no tempo, o terremoto vai se apagando. */
  private fade(event: WorldEvent, now: number): number {
    return this.at !== undefined && event.kind === "quake" ? 1 - (0.85 * (now - Date.parse(event.time))) / QUAKE_LINGER : 1;
  }

  /** Desenha uma imagem uma vez só e devolve o nome dela no mapa. */
  private sprite(name: string, width: number, height: number, draw: (context: CanvasRenderingContext2D) => void): string {
    if (this.map.hasImage(name)) return name;
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [width * 2, height * 2];
    const context = canvas.getContext("2d")!;
    context.scale(2, 2);
    draw(context);
    this.map.addImage(name, context.getImageData(0, 0, canvas.width, canvas.height), { pixelRatio: 2 });
    return name;
  }

  /** Um ponto de luz: miolo branco e a cor se espalhando em volta. */
  private glow(color: string): string {
    return this.sprite(`glow-${color}`, GLOW, GLOW, (context) => {
      const light = context.createRadialGradient(GLOW / 2, GLOW / 2, 0, GLOW / 2, GLOW / 2, GLOW / 2);
      for (const [at, tone] of [[0, "#fff"], [0.1, "#fff"], [0.17, color], [0.32, `${color}88`], [0.6, `${color}22`], [1, `${color}00`]] as const) light.addColorStop(at, tone);
      context.fillStyle = light;
      context.fillRect(0, 0, GLOW, GLOW);
    });
  }

  /** A plaquinha com a temperatura da água. */
  private tag(color: string): string {
    return this.sprite(`tag-${color}`, 44, 28, (context) => {
      context.beginPath();
      context.roundRect(2, 2, 40, 24, 12);
      context.fillStyle = "#0b1119e6";
      context.fill();
      context.strokeStyle = color;
      context.lineWidth = 1.6;
      context.stroke();
    });
  }

  private paintCameras(cameras: Camera[]): void {
    this.source("events")?.setData(collection(cameras.map(cameraPoint)));
    this.overlay.setPulses(this.camera ? [{ longitude: this.camera.longitude, latitude: this.camera.latitude, color: "#ffffff", size: 7, reach: 28 }] : []);
    this.source("alerts")?.setData(EMPTY);
    this.source("tracks")?.setData(EMPTY);
    this.source("selected")?.setData(this.camera ? collection([{ ...cameraPoint(this.camera), properties: {} }]) : EMPTY);
  }

  private paintSky(): void {
    if (!this.ready) return;
    this.paintStation();
    this.paintLap();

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

  private paintFilm(): void {
    if (!this.film || !this.ready || this.filmPainted) return;
    const { backdrop } = this.film;
    if (backdrop) this.addRaster("film-backdrop", backdrop, backdrop.opacity);
    this.filmPainted = true;
    this.showFrame(this.filmFrame);
  }

  private addFrame(index: number): void {
    const { film } = this;
    const frame = film?.frames[index];
    if (film && frame) this.addRaster(`film-${index}`, { ...film, tiles: frame.tiles }, 0);
  }

  private addRaster(id: string, image: { tiles: string; tileSize: number; maxZoom: number; below: string }, opacity: number): void {
    if (this.map.getSource(id)) return;
    this.map.addSource(id, { type: "raster", tiles: [image.tiles], tileSize: image.tileSize, maxzoom: image.maxZoom });
    this.map.addLayer(
      { id, type: "raster", source: id, paint: { "raster-opacity": opacity, "raster-opacity-transition": { duration: 350 }, "raster-fade-duration": 0 } },
      image.below
    );
  }

  private removeFilm(): void {
    if (!this.film || !this.filmPainted) return;
    ["film-backdrop", ...this.film.frames.map((_, index) => `film-${index}`)].forEach((id) => {
      if (this.map.getLayer(id)) this.map.removeLayer(id);
      if (this.map.getSource(id)) this.map.removeSource(id);
    });
    this.filmPainted = false;
  }

  private paintStation(): void {
    if (!this.ready) return;
    const names: Array<[string, string]> = [[STATION_ID, "Estação Espacial"], ...(this.crafts ? Object.entries(CRAFTS).map(([id, { label }]): [string, string] => [id, label]) : [])];
    this.source("station")?.setData(
      collection(
        names.flatMap(([id, label]): Feature[] => {
          const now = stationAt(this.trackOf(id), Date.now());
          // Com três no globo, o nome diz qual é qual mesmo de longe.
          return now ? [{ type: "Feature", properties: { id, label, far: this.crafts ? label : "", importance: 30 }, geometry: { type: "Point", coordinates: [now.longitude, now.latitude] } }] : [];
        })
      )
    );
  }

  private paintLap(): void {
    if (!this.ready) return;
    this.source("station-path")?.setData(
      collection([{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: nextLap(this.trackOf(this.followed), Date.now()) } }])
    );
  }

  private async addIcons(): Promise<void> {
    const orbs: Array<[name: string, color: string, symbol: string]> = [
      ...(["storm", "volcano", "fire", "flood", "drought", "tsunami"] as const).map((kind): [string, string, string] => [kind, KINDS[kind].color, KINDS[kind].symbol]),
      ...([1, 2, 3] as AlertLevel[]).map((level): [string, string, string] => [`alert-${level}`, ALERT_COLORS[level], KINDS.alert.symbol.replaceAll("currentColor", level === 3 ? "#fff" : "#2b1800")]),
      ...[4, 4.5, 5, 6].map(quakeColor).map((color): [string, string, string] => [`quake-${color}`, color, ""]),
      ...Object.entries({ station: STATION, ...CRAFTS, camera: CAMERA, tv: TV, ...POINTS }).map(([kind, { color, symbol }]): [string, string, string] => [kind, color, symbol])
    ];
    await Promise.all(
      orbs.map(async ([name, color, symbol]) => {
        const image = new Image(112, 112);
        image.src = `data:image/svg+xml,${encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" width="112" height="112" viewBox="0 0 56 56"><defs>` +
            `<radialGradient id="g" cx=".34" cy=".26" r=".85"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-opacity=".42"/></radialGradient>` +
            `<radialGradient id="h"><stop offset=".5" stop-color="${color}" stop-opacity=".7"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient></defs>` +
            `<circle cx="28" cy="28" r="28" fill="url(#h)"/><circle cx="28" cy="28" r="${ORB}" fill="${color}"/><circle cx="28" cy="28" r="${ORB}" fill="url(#g)"/>` +
            `<g transform="translate(18.6 18.6) scale(.78)">${symbol}</g></svg>`
        )}`;
        await image.decode();
        if (!this.map.hasImage(name)) this.map.addImage(name, image, { pixelRatio: 2 });
      })
    );
  }
}
