import { useEffect } from "react";
import { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import type { Feature, FeatureCollection, Point } from "geojson";
import { WeatherGridPoint } from "../../features/weather/useWeatherGrid";
import { useMapInstance } from "../map/useMapInstance";
import { ensureMapSymbols, MAP_SYMBOLS } from "../map/mapSymbols";

const SOURCE_ID = "world-monitor-weather-grid";
const TEMP_GLOW_LAYER_ID = "weather-temperature-glow";
const TEMP_LAYER_ID = "weather-temperature-points";
const RAIN_LAYER_ID = "weather-rain-points";
const WIND_LAYER_ID = "weather-wind-arrows";

interface WeatherProperties {
  id: string;
  temperature: number;
  rain: number;
  wind: number;
  windDirection: number;
}

export function WeatherVisualLayer({
  temperatureEnabled,
  rainEnabled,
  windEnabled,
  data
}: {
  temperatureEnabled: boolean;
  rainEnabled: boolean;
  windEnabled: boolean;
  data: WeatherGridPoint[];
}) {
  const { map } = useMapInstance();

  useEffect(() => {
    if (!map) {
      return;
    }

    ensureSourceAndLayers(map);
    const source = map.getSource(SOURCE_ID);
    if (source && "setData" in source) {
      (source as GeoJSONSource).setData(toFeatureCollection(data));
    }
    setVisibility(map, TEMP_GLOW_LAYER_ID, temperatureEnabled);
    setVisibility(map, TEMP_LAYER_ID, temperatureEnabled);
    setVisibility(map, RAIN_LAYER_ID, rainEnabled);
    setVisibility(map, WIND_LAYER_ID, windEnabled);
  }, [data, map, rainEnabled, temperatureEnabled, windEnabled]);

  return null;
}

function ensureSourceAndLayers(map: MapLibreMap) {
  ensureMapSymbols(map);

  if (!map.getSource(SOURCE_ID)) {
    map.addSource(SOURCE_ID, {
      type: "geojson",
      data: emptyFeatureCollection()
    });
  }

  if (!map.getLayer(TEMP_GLOW_LAYER_ID)) {
    map.addLayer({
      id: TEMP_GLOW_LAYER_ID,
      type: "circle",
      source: SOURCE_ID,
      paint: {
        "circle-color": [
          "interpolate",
          ["linear"],
          ["get", "temperature"],
          -10,
          "#4f8cff",
          5,
          "#54c8ff",
          18,
          "#80e0a2",
          28,
          "#f4cc62",
          38,
          "#ff6d6d"
        ],
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 48, 5, 90, 10, 140],
        "circle-opacity": 0.26,
        "circle-blur": 1
      }
    });
  }

  if (!map.getLayer(TEMP_LAYER_ID)) {
    map.addLayer({
      id: TEMP_LAYER_ID,
      type: "symbol",
      source: SOURCE_ID,
      minzoom: 2,
      layout: {
        "text-field": ["concat", ["to-string", ["round", ["get", "temperature"]]], "°"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 2, 10, 8, 13],
        "text-allow-overlap": false
      },
      paint: {
        "text-color": [
          "interpolate",
          ["linear"],
          ["get", "temperature"],
          -10,
          "#4f8cff",
          5,
          "#54c8ff",
          18,
          "#80e0a2",
          28,
          "#f4cc62",
          38,
          "#ff6b6b"
        ],
        "text-halo-color": "rgba(7, 17, 31, 0.92)",
        "text-halo-width": 1.5
      }
    });
  }

  if (!map.getLayer(RAIN_LAYER_ID)) {
    map.addLayer({
      id: RAIN_LAYER_ID,
      type: "symbol",
      source: SOURCE_ID,
      filter: [">", ["get", "rain"], 0.05],
      layout: {
        "icon-image": [
          "step",
          ["get", "rain"],
          MAP_SYMBOLS.rainLight,
          2,
          MAP_SYMBOLS.rainModerate,
          10,
          MAP_SYMBOLS.rainHeavy
        ],
        "icon-size": ["interpolate", ["linear"], ["get", "rain"], 0, 0.35, 5, 0.52, 25, 0.72],
        "icon-allow-overlap": false
      }
    });
  }

  if (!map.getLayer(WIND_LAYER_ID)) {
    map.addLayer({
      id: WIND_LAYER_ID,
      type: "symbol",
      source: SOURCE_ID,
      layout: {
        "icon-image": MAP_SYMBOLS.wind,
        "icon-size": ["interpolate", ["linear"], ["get", "wind"], 0, 0.32, 40, 0.62, 90, 0.82],
        "icon-rotate": ["get", "windDirection"],
        "icon-rotation-alignment": "map",
        "icon-allow-overlap": true,
        "icon-ignore-placement": true
      }
    });
  }
}

function setVisibility(map: MapLibreMap, layerId: string, enabled: boolean) {
  if (map.getLayer(layerId)) {
    map.setLayoutProperty(layerId, "visibility", enabled ? "visible" : "none");
  }
}

function toFeatureCollection(data: WeatherGridPoint[]): FeatureCollection<Point, WeatherProperties> {
  return {
    type: "FeatureCollection",
    features: data.flatMap((point): Feature<Point, WeatherProperties>[] => {
      const temperature = point.current.temperatureC;
      if (typeof temperature !== "number") {
        return [];
      }
      return [
        {
          type: "Feature",
          geometry: {
            type: "Point",
            coordinates: [point.longitude, point.latitude]
          },
          properties: {
            id: point.id,
            temperature,
            rain: point.current.rainMm ?? point.current.precipitationMm ?? 0,
            wind: point.current.windKmh ?? 0,
            windDirection: point.current.windDirectionDegrees ?? 0
          }
        }
      ];
    })
  };
}

function emptyFeatureCollection(): FeatureCollection<Point, WeatherProperties> {
  return {
    type: "FeatureCollection",
    features: []
  };
}
