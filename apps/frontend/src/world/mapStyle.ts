import type { ExpressionSpecification, GeoJSONSourceSpecification, LayerSpecification, StyleSpecification } from "maplibre-gl";
import type { FeatureCollection } from "geojson";

export const EMPTY: FeatureCollection = { type: "FeatureCollection", features: [] };

export const ALERT_OPACITY: ExpressionSpecification = ["step", ["zoom"], ["case", ["get", "selected"], 0.24, ["get", "strong"], 0.14, 0], 2, ["case", ["get", "selected"], 0.24, 0.13]];

const SEA = "#0c2338";
const LAND = "#151e28";
const TEXT = { "text-color": "#eef4f9", "text-halo-color": "#0b1119", "text-halo-width": 1.4 } as const;
/** O enxame de pontos das câmeras, dos canais e das rádios cresce ao aproximar. */
const DOT = [1, 1.5, 4, 3, 8, 6] as const;
/** A mesma foto da Terra da NASA, em blocos: aparece quando a do globo inteiro já ficaria borrada. */
const RELIEF = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg";
const REGULAR = ["Noto Sans Regular"];
const BOLD = ["Noto Sans Bold"];

const geojson = (data: GeoJSONSourceSpecification["data"]): GeoJSONSourceSpecification => ({ type: "geojson", data });
const name: ExpressionSpecification = ["coalesce", ["get", "name:pt"], ["get", "name:latin"], ["get", "name"]];
const byZoom = (...stops: number[]) => ["interpolate", ["linear"], ["zoom"], ...stops] as ExpressionSpecification;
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

/** A partir deste zoom, as câmeras e os canais ganham ícone e nome. */
const NEAR = 4.6;

const labelled = (offset: number) => ({
  "text-font": BOLD,
  "text-size": 12.5,
  "text-anchor": "top" as const,
  "text-offset": [0, offset] as [number, number],
  "text-optional": true
});

/** Pontos de luz: um brilho em volta e um miolo claro. */
function dots(id: string, source: string, filter: ExpressionSpecification, color: string | ExpressionSpecification, maxzoom = 24): LayerSpecification[] {
  const radius = (scale: number) => byZoom(...DOT.map((value, i) => (i % 2 === 1 ? value * scale : value)));
  return [
    { id: `${id}-halo`, type: "circle", source, maxzoom, filter, paint: { "circle-radius": radius(3.4), "circle-color": color, "circle-blur": 1, "circle-opacity": 0.75 } },
    { id: `${id}-dots`, type: "circle", source, maxzoom, filter, paint: { "circle-radius": radius(1), "circle-color": "#fff", "circle-opacity": 0.9 } }
  ];
}

/** Mapa com as cores do Terra Radar, do globo até a rua, sobre os dados abertos do OpenFreeMap. */
export function mapStyle(projection: "globe" | "mercator"): StyleSpecification {
  return {
    version: 8,
    projection: { type: projection },
    sky: { "atmosphere-blend": 0 },
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sources: {
      planet: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
      relief: { type: "raster", tiles: [RELIEF], tileSize: 256, maxzoom: 8 },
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
          "fill-color": ["match", ["get", "class"], ["wood"], "#142a22", ["grass", "farmland"], "#182720", "ice", "#33475a", "sand", "#2a271e", "wetland", "#142b2a", LAND],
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
        paint: { "fill-color": "#1c2733", "fill-opacity": 0.8 }
      },
      {
        id: "park",
        type: "fill",
        source: "planet",
        "source-layer": "park",
        minzoom: 5,
        paint: { "fill-color": "#16372a", "fill-opacity": 0.45 }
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
        paint: { "fill-color": "#26323f", "fill-outline-color": "#33414f", "fill-opacity": byZoom(13, 0, 14.5, 1) }
      },
      road("road-path", ["path", "track"], 14, "#3b4754", [14, 0.6, 18, 3]),
      road("road-small-case", ["minor", "service"], 13, "#0f161e", [13, 1.4, 18, 15]),
      road("road-main-case", ["secondary", "tertiary"], 10, "#0f161e", [10, 1.2, 18, 21]),
      road("road-big-case", ["motorway", "trunk", "primary"], 6, "#0f161e", [6, 1, 12, 4, 18, 28]),
      road("road-small", ["minor", "service"], 13.5, "#2d3947", [13.5, 0.8, 18, 12]),
      road("road-main", ["secondary", "tertiary"], 11, "#3d4a59", [11, 1.2, 18, 17]),
      road("road-big", ["motorway", "trunk", "primary"], 7, "#a17b36", [7, 0.7, 12, 2.6, 18, 23]),
      {
        id: "relief",
        type: "raster",
        source: "relief",
        minzoom: 3,
        maxzoom: 7.5,
        paint: { "raster-opacity": byZoom(5.6, 1, 7.2, 0), "raster-brightness-max": 0.92, "raster-contrast": 0.05 }
      },
      {
        id: "states",
        type: "line",
        source: "planet",
        "source-layer": "boundary",
        minzoom: 2.5,
        filter: ["all", ["==", ["get", "admin_level"], 4], ["!=", ["get", "maritime"], 1]],
        paint: { "line-color": "#9fb2c4", "line-opacity": byZoom(2.5, 0, 3.5, 0.4), "line-width": byZoom(3, 0.6, 10, 1.4) }
      },
      {
        id: "countries",
        type: "line",
        source: "planet",
        "source-layer": "boundary",
        filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1], ["!=", ["get", "disputed"], 1]],
        paint: { "line-color": "#c6d5e3", "line-opacity": byZoom(1.4, 0, 2.4, 0.3, 5, 0.65), "line-width": byZoom(1, 0.6, 6, 1.5, 12, 2.6) }
      },
      {
        id: "disputed",
        type: "line",
        source: "planet",
        "source-layer": "boundary",
        filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1], ["==", ["get", "disputed"], 1]],
        paint: { "line-color": "#c6d5e3", "line-opacity": byZoom(1.4, 0, 2.4, 0.3, 5, 0.65), "line-width": byZoom(1, 0.5, 6, 1.3), "line-dasharray": [3, 2] }
      },
      {
        id: "alert-fill",
        type: "fill",
        source: "alerts",
        paint: { "fill-color": ["get", "color"], "fill-opacity": ALERT_OPACITY }
      },
      {
        id: "alert-glow",
        type: "line",
        source: "alerts",
        filter: ["any", ["get", "selected"], ["get", "strong"]],
        paint: { "line-color": ["get", "color"], "line-width": 6, "line-blur": 4, "line-opacity": 0.4 }
      },
      {
        id: "alert-line",
        type: "line",
        source: "alerts",
        layout: { "line-join": "round" },
        paint: {
          "line-color": ["get", "color"],
          "line-width": ["case", ["get", "selected"], 2.4, 1.3],
          "line-opacity": ["step", ["zoom"], ["case", ["any", ["get", "selected"], ["get", "strong"]], 1, 0], 2, 1]
        }
      },
      {
        id: "plates",
        type: "line",
        source: "plates",
        layout: { visibility: "none" },
        paint: { "line-color": "#ff7a4a", "line-width": 1.8, "line-dasharray": [3, 1.5] }
      },
      {
        id: "track-line",
        type: "line",
        source: "tracks",
        filter: ["==", ["geometry-type"], "LineString"],
        paint: { "line-color": "#4aa8ff", "line-width": 2.5 }
      },
      {
        id: "track-point",
        type: "circle",
        source: "tracks",
        filter: ["==", ["geometry-type"], "Point"],
        minzoom: 2.5,
        paint: { "circle-radius": 3, "circle-color": "#fff", "circle-stroke-color": "#4aa8ff", "circle-stroke-width": 1.5 }
      },
      {
        id: "street-name",
        type: "symbol",
        source: "planet",
        "source-layer": "transportation_name",
        minzoom: 14,
        layout: { "symbol-placement": "line", "text-field": name, "text-font": REGULAR, "text-size": 12 },
        paint: { ...TEXT, "text-color": "#c3cfda" }
      },
      {
        id: "ocean-name",
        type: "symbol",
        source: "planet",
        "source-layer": "water_name",
        minzoom: 2.6,
        filter: ["match", ["geometry-type"], ["Point", "MultiPoint"], true, false],
        layout: { "text-field": name, "text-font": ["Noto Sans Italic"], "text-size": byZoom(1, 11, 6, 15), "text-max-width": 6 },
        paint: { "text-color": "#9cc4e4", "text-halo-color": "#06121f", "text-halo-width": 1 }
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
        paint: TEXT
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
        paint: { ...TEXT, "text-color": "#a7b6c2" }
      },
      {
        id: "country-name",
        type: "symbol",
        source: "planet",
        "source-layer": "place",
        minzoom: 2.3,
        maxzoom: 8,
        filter: ["all", ["==", ["get", "class"], "country"], ["<=", ["coalesce", ["get", "rank"], 9], ["step", ["zoom"], 1, 1.5, 2, 2.5, 3, 3.5, 9]]],
        layout: {
          "text-field": name,
          "text-font": BOLD,
          "text-size": byZoom(1, 11.5, 5, 16),
          "text-max-width": 7,
          "symbol-sort-key": ["coalesce", ["get", "rank"], 9]
        },
        paint: TEXT
      },
      {
        id: "station-path",
        type: "line",
        source: "station-path",
        paint: { "line-color": "#b79bff", "line-width": 1.6, "line-opacity": 0.75, "line-dasharray": [2, 2] }
      },
      {
        id: "wave-glow",
        type: "line",
        source: "waves",
        filter: ["==", ["get", "wave"], "slow"],
        paint: { "line-color": "#ff5b45", "line-width": 16, "line-opacity": 0.25, "line-blur": 8 }
      },
      {
        id: "wave",
        type: "line",
        source: "waves",
        filter: ["has", "wave"],
        paint: {
          "line-color": ["match", ["get", "wave"], "slow", "#ff5b45", "#ffb400"],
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
        paint: TEXT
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
        id: "selected",
        type: "circle",
        source: "selected",
        paint: { "circle-radius": 11, "circle-color": "#ffd257", "circle-opacity": 0.25, "circle-stroke-color": "#ffd257", "circle-stroke-width": 2.5 }
      },
      {
        id: "bolts",
        type: "circle",
        source: "bolts",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 1.6, 4, 3, 8, 6],
          "circle-color": ["interpolate", ["linear"], ["get", "age"], 0, "#fff2a8", 2, "#ffb52e", 7, "#ff7a2b", 15, "#c43a2a"],
          "circle-opacity": ["interpolate", ["linear"], ["get", "age"], 0, 1, 15, 0.35],
          "circle-blur": 0.35
        }
      },
      {
        id: "strike-glow",
        type: "circle",
        source: "strikes",
        paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 9, 6, 26], "circle-color": "#cfe4ff", "circle-blur": 0.9 }
      },
      {
        id: "strike",
        type: "circle",
        source: "strikes",
        paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 2.6, 6, 6], "circle-color": "#fff", "circle-stroke-color": "#ffb300", "circle-stroke-width": 1.5 }
      },
      ...dots("radio", "radios", ["!", ["get", "on"]], "#e0489f"),
      {
        id: "radio-on",
        type: "circle",
        source: "radios",
        filter: ["get", "on"],
        paint: { "circle-radius": 7, "circle-color": "#ffd257", "circle-stroke-color": "#fff", "circle-stroke-width": 2 }
      },
      {
        id: "radio-name",
        type: "symbol",
        source: "radios",
        minzoom: 4.5,
        layout: { "text-field": ["get", "label"], "text-font": BOLD, "text-size": 12.5, "text-anchor": "top", "text-offset": [0, 0.8] },
        paint: TEXT
      },
      ...dots("camera", "events", ["has", "dot"], ["get", "dot"], NEAR),
      {
        id: "camera-icons",
        type: "symbol",
        source: "events",
        minzoom: NEAR,
        filter: ["has", "dot"],
        layout: { ...labelled(1.3), "icon-image": ["get", "icon"], "icon-size": 0.72, "icon-allow-overlap": true, "text-field": ["get", "label"] },
        paint: TEXT
      },
      {
        id: "glow",
        type: "symbol",
        source: "events",
        filter: ["has", "glow"],
        layout: {
          "icon-image": ["get", "glow"],
          "icon-size": ["get", "size"],
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
          "symbol-sort-key": ["get", "importance"]
        },
        paint: { "icon-opacity": ["get", "fade"] }
      },
      {
        id: "cluster",
        type: "circle",
        source: "events",
        filter: ["has", "count"],
        paint: { "circle-radius": ["get", "radius"], "circle-color": "#0b1119", "circle-stroke-color": ["get", "color"], "circle-stroke-width": 1.8 }
      },
      {
        id: "cluster-count",
        type: "symbol",
        source: "events",
        filter: ["has", "count"],
        layout: { "text-field": ["to-string", ["get", "count"]], "text-font": BOLD, "text-size": 12, "text-allow-overlap": true, "text-ignore-placement": true },
        paint: { "text-color": "#fff" }
      },
      {
        id: "orbs",
        type: "symbol",
        source: "events",
        filter: ["has", "orb"],
        layout: {
          ...labelled(1.7),
          "icon-image": ["get", "orb"],
          "icon-size": ["get", "size"],
          "icon-allow-overlap": true,
          "text-field": ["step", ["zoom"], "", 2.8, ["get", "label"]],
          "symbol-sort-key": ["get", "importance"]
        },
        paint: { ...TEXT, "icon-opacity": ["get", "fade"] }
      },
      {
        id: "magnitude",
        type: "symbol",
        source: "events",
        filter: ["has", "magnitude"],
        layout: {
          "text-field": ["get", "magnitude"],
          "text-font": BOLD,
          "text-size": 12.5,
          "text-allow-overlap": true,
          "text-ignore-placement": true,
          "symbol-sort-key": ["get", "importance"]
        },
        paint: { "text-color": "#fff", "text-opacity": ["get", "fade"] }
      },
      {
        id: "tags",
        type: "symbol",
        source: "events",
        filter: ["has", "tag"],
        layout: { "icon-image": ["get", "tag"], "text-field": ["get", "label"], "text-font": BOLD, "text-size": 13, "icon-padding": 1, "text-padding": 0 },
        paint: { "text-color": "#fff" }
      },
      {
        id: "station",
        type: "symbol",
        source: "station",
        layout: {
          "icon-image": ["get", "id"],
          "icon-size": 0.95,
          "icon-allow-overlap": true,
          "text-field": ["step", ["zoom"], ["get", "far"], 2, ["get", "label"]],
          "text-font": BOLD,
          "text-size": 12.5,
          "text-anchor": "top",
          "text-offset": [0, 1.7],
          "text-optional": true
        },
        paint: TEXT
      }
    ]
  };
}
