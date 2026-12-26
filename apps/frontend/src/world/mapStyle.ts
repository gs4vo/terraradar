import type { ExpressionSpecification, GeoJSONSourceSpecification, LayerSpecification, StyleSpecification } from "maplibre-gl";
import type { FeatureCollection } from "geojson";
import { nightSide } from "./night";

export const EMPTY: FeatureCollection = { type: "FeatureCollection", features: [] };

export const ALERT_OPACITY: ExpressionSpecification = ["case", ["get", "selected"], 0.6, 0.42];

const SEA = "#6db9de";
const LAND = "#f4eedb";
const REGULAR = ["Noto Sans Regular"];
const BOLD = ["Noto Sans Bold"];

const geojson = (data: GeoJSONSourceSpecification["data"]): GeoJSONSourceSpecification => ({ type: "geojson", data });
const name: ExpressionSpecification = ["coalesce", ["get", "name:pt"], ["get", "name:latin"], ["get", "name"]];
const byZoom = (...stops: number[]) => ["interpolate", ["linear"], ["zoom"], ...stops] as ExpressionSpecification;
const byMagnitude = (...stops: number[]) =>
  ["interpolate", ["linear"], ["get", "magnitude"], ...stops] as ExpressionSpecification;
const ofClass = (...classes: string[]): ExpressionSpecification => ["match", ["get", "class"], classes, true, false];

const road = (
  id: string,
  classes: string[],
  minzoom: number,
  color: string,
  widths: number[]
): LayerSpecification => ({
  id,
  type: "line",
  source: "planet",
  "source-layer": "transportation",
  minzoom,
  filter: ofClass(...classes),
  layout: { "line-cap": "round", "line-join": "round" },
  paint: { "line-color": color, "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], ...widths] as ExpressionSpecification }
});

/** Mapa com as cores do Terra Radar, do globo até a rua, sobre os dados abertos do OpenFreeMap. */
export function mapStyle(projection: "globe" | "mercator"): StyleSpecification {
  return {
    version: 8,
    projection: { type: projection },
    sky: { "atmosphere-blend": byZoom(0, 0.8, 5, 0.5, 7, 0) },
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sources: {
      planet: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
      night: geojson(nightSide()),
      alerts: geojson(EMPTY),
      station: geojson(EMPTY),
      "station-path": geojson(EMPTY),
      plates: geojson(EMPTY),
      tracks: geojson(EMPTY),
      events: geojson(EMPTY),
      selected: geojson(EMPTY),
      waves: geojson(EMPTY),
      radios: geojson(EMPTY),
      bolts: geojson(EMPTY),
      strikes: geojson(EMPTY),
      shape: geojson(EMPTY)
    },
    layers: [
      { id: "land", type: "background", paint: { "background-color": LAND } },
      {
        id: "cover",
        type: "fill",
        source: "planet",
        "source-layer": "landcover",
        paint: {
          "fill-color": ["match", ["get", "class"], ["wood"], "#c5dba6", ["grass", "farmland"], "#dde6bb", "ice", "#ffffff", "sand", "#f7e6b8", "wetland", "#c9dfc4", LAND],
          "fill-opacity": 0.75,
          "fill-antialias": false
        }
      },
      {
        id: "town",
        type: "fill",
        source: "planet",
        "source-layer": "landuse",
        minzoom: 7,
        filter: ofClass("residential", "commercial", "industrial", "retail"),
        paint: { "fill-color": "#e9dfcb", "fill-opacity": 0.8 }
      },
      {
        id: "park",
        type: "fill",
        source: "planet",
        "source-layer": "park",
        minzoom: 5,
        paint: { "fill-color": "#b7d695", "fill-opacity": 0.45 }
      },
      {
        id: "water",
        type: "fill",
        source: "planet",
        "source-layer": "water",
        filter: ["!=", ["get", "brunnel"], "tunnel"],
        paint: { "fill-color": SEA }
      },
      {
        id: "river",
        type: "line",
        source: "planet",
        "source-layer": "waterway",
        minzoom: 5,
        paint: { "line-color": SEA, "line-width": byZoom(5, 0.6, 10, 1.4, 15, 4) }
      },
      {
        id: "building",
        type: "fill",
        source: "planet",
        "source-layer": "building",
        minzoom: 13,
        paint: { "fill-color": "#ddd0b8", "fill-outline-color": "#c7b797", "fill-opacity": byZoom(13, 0, 14.5, 1) }
      },
      road("road-path", ["path", "track"], 14, "#cdbb95", [14, 0.6, 18, 3]),
      road("road-small-case", ["minor", "service"], 13, "#d9ccb0", [13, 1.4, 18, 15]),
      road("road-main-case", ["secondary", "tertiary"], 10, "#d3bf93", [10, 1.2, 18, 21]),
      road("road-big-case", ["motorway", "trunk", "primary"], 6, "#d9a94a", [6, 1, 12, 4, 18, 28]),
      road("road-small", ["minor", "service"], 13.5, "#ffffff", [13.5, 0.8, 18, 12]),
      road("road-main", ["secondary", "tertiary"], 11, "#fffaf0", [11, 1.2, 18, 17]),
      road("road-big", ["motorway", "trunk", "primary"], 7, "#ffdf8c", [7, 0.7, 12, 2.6, 18, 23]),
      { id: "dim", type: "background", layout: { visibility: "none" }, paint: { "background-color": "#10133c", "background-opacity": 0.72 } },
      {
        id: "states",
        type: "line",
        source: "planet",
        "source-layer": "boundary",
        minzoom: 2.5,
        filter: ["all", ["==", ["get", "admin_level"], 4], ["!=", ["get", "maritime"], 1]],
        paint: { "line-color": "#cbbf9f", "line-width": byZoom(3, 0.7, 10, 1.6) }
      },
      {
        id: "countries",
        type: "line",
        source: "planet",
        "source-layer": "boundary",
        filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1], ["!=", ["get", "disputed"], 1]],
        paint: { "line-color": "#a99b78", "line-width": byZoom(1, 0.6, 6, 1.6, 12, 3) }
      },
      {
        id: "disputed",
        type: "line",
        source: "planet",
        "source-layer": "boundary",
        filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1], ["==", ["get", "disputed"], 1]],
        paint: { "line-color": "#a99b78", "line-width": byZoom(1, 0.5, 6, 1.3), "line-dasharray": [3, 2] }
      },
      {
        id: "night",
        type: "fill",
        source: "night",
        maxzoom: 9,
        paint: { "fill-color": "#1c2f8f", "fill-opacity": byZoom(5, 0.36, 8, 0), "fill-antialias": false }
      },
      {
        id: "alert-fill",
        type: "fill",
        source: "alerts",
        paint: { "fill-color": ["get", "color"], "fill-opacity": ALERT_OPACITY }
      },
      {
        id: "alert-line",
        type: "line",
        source: "alerts",
        layout: { "line-join": "round" },
        paint: { "line-color": ["get", "edge"], "line-width": ["case", ["get", "selected"], 3.5, 1.2] }
      },
      {
        id: "plates",
        type: "line",
        source: "plates",
        layout: { visibility: "none" },
        paint: { "line-color": "#e2572b", "line-width": 1.8, "line-dasharray": [3, 1.5] }
      },
      {
        id: "track-line",
        type: "line",
        source: "tracks",
        filter: ["==", ["geometry-type"], "LineString"],
        paint: { "line-color": "#2868c7", "line-width": 2.5 }
      },
      {
        id: "track-point",
        type: "circle",
        source: "tracks",
        filter: ["==", ["geometry-type"], "Point"],
        minzoom: 2.5,
        paint: { "circle-radius": 3, "circle-color": "#fff", "circle-stroke-color": "#2868c7", "circle-stroke-width": 1.5 }
      },
      {
        id: "street-name",
        type: "symbol",
        source: "planet",
        "source-layer": "transportation_name",
        minzoom: 14,
        layout: { "symbol-placement": "line", "text-field": name, "text-font": REGULAR, "text-size": 12 },
        paint: { "text-color": "#5c5546", "text-halo-color": "#fffaf0", "text-halo-width": 1.5 }
      },
      {
        id: "ocean-name",
        type: "symbol",
        source: "planet",
        "source-layer": "water_name",
        filter: ["match", ["geometry-type"], ["Point", "MultiPoint"], true, false],
        layout: { "text-field": name, "text-font": ["Noto Sans Italic"], "text-size": byZoom(1, 11, 6, 15), "text-max-width": 6 },
        paint: { "text-color": "#1f5f86", "text-halo-color": "#a9d9ef", "text-halo-width": 1 }
      },
      {
        id: "place",
        type: "symbol",
        source: "planet",
        "source-layer": "place",
        minzoom: 3,
        filter: ofClass("city", "town", "village", "suburb", "neighbourhood"),
        layout: {
          "text-field": name,
          "text-font": ["case", ["==", ["get", "class"], "city"], ["literal", BOLD], ["literal", REGULAR]],
          "text-size": ["interpolate", ["linear"], ["zoom"], 3, 11, 8, ["match", ["get", "class"], "city", 16, 12.5], 14, ["match", ["get", "class"], "city", 21, 14]],
          "text-max-width": 8,
          "symbol-sort-key": ["coalesce", ["get", "rank"], 99]
        },
        paint: { "text-color": "#3d3a4d", "text-halo-color": "#fffaf0", "text-halo-width": 1.5 }
      },
      {
        id: "state-name",
        type: "symbol",
        source: "planet",
        "source-layer": "place",
        minzoom: 4.5,
        maxzoom: 8,
        filter: ofClass("state", "province"),
        layout: { "text-field": name, "text-font": REGULAR, "text-size": 12, "text-letter-spacing": 0.08, "text-max-width": 7 },
        paint: { "text-color": "#877a5a", "text-halo-color": "#fffaf0", "text-halo-width": 1.3 }
      },
      {
        id: "country-name",
        type: "symbol",
        source: "planet",
        "source-layer": "place",
        maxzoom: 8,
        filter: ["all", ["==", ["get", "class"], "country"], ["<=", ["coalesce", ["get", "rank"], 9], ["step", ["zoom"], 1, 1.5, 2, 2.5, 3, 3.5, 9]]],
        layout: {
          "text-field": name,
          "text-font": BOLD,
          "text-size": byZoom(1, 11.5, 5, 16),
          "text-max-width": 7,
          "symbol-sort-key": ["coalesce", ["get", "rank"], 9]
        },
        paint: { "text-color": "#2c2f5e", "text-halo-color": "#fffaf0", "text-halo-width": 1.6 }
      },
      {
        id: "station-path",
        type: "line",
        source: "station-path",
        paint: { "line-color": "#5b2fb0", "line-width": 1.8, "line-opacity": 0.7, "line-dasharray": [2, 2] }
      },
      {
        id: "wave-glow",
        type: "line",
        source: "waves",
        filter: ["==", ["get", "wave"], "slow"],
        paint: { "line-color": "#d8402f", "line-width": 16, "line-opacity": 0.25, "line-blur": 8 }
      },
      {
        id: "wave",
        type: "line",
        source: "waves",
        filter: ["has", "wave"],
        paint: {
          "line-color": ["match", ["get", "wave"], "slow", "#d8402f", "#ffb400"],
          "line-width": ["match", ["get", "wave"], "slow", 3.5, 2]
        }
      },
      {
        id: "wave-city",
        type: "circle",
        source: "waves",
        filter: ["has", "label"],
        paint: { "circle-radius": 7, "circle-color": "#ffd257", "circle-stroke-color": "#1b1d4a", "circle-stroke-width": 2.5 }
      },
      {
        id: "wave-city-name",
        type: "symbol",
        source: "waves",
        filter: ["has", "label"],
        layout: {
          "text-field": ["get", "label"],
          "text-font": BOLD,
          "text-size": 15,
          "text-anchor": "top",
          "text-offset": [0, 0.8],
          "text-allow-overlap": true
        },
        paint: { "text-color": "#1b1d4a", "text-halo-color": "#fff", "text-halo-width": 2 }
      },
      {
        id: "shape-fill",
        type: "fill",
        source: "shape",
        paint: { "fill-color": ["get", "color"], "fill-opacity": 0.45 }
      },
      {
        id: "shape-line",
        type: "line",
        source: "shape",
        layout: { "line-join": "round" },
        paint: { "line-color": ["get", "color"], "line-width": 3 }
      },
      {
        id: "recent",
        type: "circle",
        source: "events",
        filter: ["all", ["==", ["get", "kind"], "quake"], ["get", "recent"]],
        paint: { "circle-radius": byMagnitude(4, 10, 5, 17, 7, 34), "circle-color": ["get", "color"], "circle-opacity": ["*", 0.28, ["get", "fade"]] }
      },
      {
        id: "selected",
        type: "circle",
        source: "selected",
        paint: {
          "circle-radius": byMagnitude(4, 15, 5, 19, 7, 31),
          "circle-color": "#ffd257",
          "circle-opacity": 0.45,
          "circle-stroke-color": "#ffd257",
          "circle-stroke-width": 3
        }
      },
      {
        id: "bolts",
        type: "circle",
        source: "bolts",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 1.6, 4, 3, 8, 6],
          "circle-color": ["interpolate", ["linear"], ["get", "age"], 0, "#ffe34d", 4, "#ff9d1f", 15, "#c8321f"],
          "circle-opacity": ["interpolate", ["linear"], ["get", "age"], 0, 1, 15, 0.35],
          "circle-stroke-color": "#4a1d00",
          "circle-stroke-opacity": 0.45,
          "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 1, 0, 4, 0.8]
        }
      },
      {
        id: "strike-glow",
        type: "circle",
        source: "strikes",
        paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 9, 6, 26], "circle-color": "#fff3a0", "circle-blur": 0.9 }
      },
      {
        id: "strike",
        type: "circle",
        source: "strikes",
        paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 2.6, 6, 6], "circle-color": "#fff", "circle-stroke-color": "#ffb300", "circle-stroke-width": 1.5 }
      },
      {
        id: "radios",
        type: "circle",
        source: "radios",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 2.6, 5, 6, 9, 9],
          "circle-color": ["case", ["get", "on"], "#ffd257", "#c2338f"],
          "circle-stroke-color": "#fff",
          "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 1, 0.6, 5, 1.5]
        }
      },
      {
        id: "radio-on",
        type: "circle",
        source: "radios",
        filter: ["get", "on"],
        paint: { "circle-radius": 10, "circle-color": "#ffd257", "circle-stroke-color": "#1b1d4a", "circle-stroke-width": 3 }
      },
      {
        id: "radio-name",
        type: "symbol",
        source: "radios",
        minzoom: 4.5,
        layout: { "text-field": ["get", "label"], "text-font": BOLD, "text-size": 12.5, "text-anchor": "top", "text-offset": [0, 0.8] },
        paint: { "text-color": "#1b1d4a", "text-halo-color": "#fff", "text-halo-width": 1.6 }
      },
      {
        id: "quakes",
        type: "circle",
        source: "events",
        filter: ["==", ["get", "kind"], "quake"],
        paint: {
          "circle-radius": byMagnitude(4, 4.5, 5, 10, 7, 22),
          "circle-color": ["get", "color"],
          "circle-stroke-color": "#fff",
          "circle-stroke-width": 1.5,
          "circle-stroke-opacity": ["get", "fade"],
          "circle-opacity": ["*", 0.92, ["get", "fade"]]
        }
      },
      {
        id: "quake-label",
        type: "symbol",
        source: "events",
        filter: ["all", ["==", ["get", "kind"], "quake"], [">=", ["get", "magnitude"], 5]],
        layout: {
          "text-field": ["get", "label"],
          "text-font": BOLD,
          "text-size": byMagnitude(5, 10, 7, 16),
          "symbol-sort-key": ["-", 0, ["get", "magnitude"]]
        },
        paint: { "text-color": "#fff", "text-opacity": ["get", "fade"] }
      },
      {
        id: "icons",
        type: "symbol",
        source: "events",
        filter: ["!=", ["get", "kind"], "quake"],
        layout: {
          "icon-image": ["match", ["get", "kind"], "webcam", "camera", ["get", "kind"]],
          // As câmeras de foto, muito mais numerosas, ficam menores que as ao vivo.
          "icon-size": ["match", ["get", "kind"], "webcam", 0.62, "tv", 0.6, ["ground", "buoy", "meteor", "person"], 0.7, "party", 0.78, "waiting", 0.52, ["wet", "dry"], 0.5, 0.95],
          "icon-allow-overlap": true,
          "text-field": ["step", ["zoom"], "", 2.5, ["get", "label"]],
          "text-font": BOLD,
          "text-size": 12.5,
          "text-anchor": "top",
          "text-offset": [0, 1.4],
          "text-optional": true
        },
        paint: { "text-color": "#1b1d4a", "text-halo-color": "#fff", "text-halo-width": 1.6 }
      },
      {
        id: "station",
        type: "symbol",
        source: "station",
        layout: {
          "icon-image": "station",
          "icon-allow-overlap": true,
          "text-field": ["step", ["zoom"], "", 2, "Estação Espacial"],
          "text-font": BOLD,
          "text-size": 12.5,
          "text-anchor": "top",
          "text-offset": [0, 1.7],
          "text-optional": true
        },
        paint: { "text-color": "#1b1d4a", "text-halo-color": "#fff", "text-halo-width": 1.6 }
      }
    ]
  };
}
