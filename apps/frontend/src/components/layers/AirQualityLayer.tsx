import { useEffect } from "react";
import { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import type { Feature, FeatureCollection, Point } from "geojson";
import { AirQualityReading } from "../../types/api";
import { useMapInstance } from "../map/useMapInstance";
import { ensureMapSymbols, MAP_SYMBOLS } from "../map/mapSymbols";

const SOURCE_ID = "world-monitor-air-quality";
const LAYER_ID = "air-quality-point";
const LABEL_LAYER_ID = "air-quality-label";

interface AirQualityProperties {
  id: string;
  pm25: number;
  category?: string;
  icon: string;
}

export function AirQualityLayer({ enabled, data }: { enabled: boolean; data: AirQualityReading[] }) {
  const { map } = useMapInstance();

  useEffect(() => {
    if (!map) {
      return;
    }

    ensureSourceAndLayers(map);
    const source = map.getSource(SOURCE_ID);
    if (source && "setData" in source) {
      (source as GeoJSONSource).setData(enabled ? toFeatureCollection(data) : emptyFeatureCollection());
    }
    setVisibility(map, enabled);
  }, [data, enabled, map]);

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

  if (!map.getLayer(LAYER_ID)) {
    map.addLayer({
      id: LAYER_ID,
      type: "symbol",
      source: SOURCE_ID,
      layout: {
        "icon-image": ["get", "icon"],
        "icon-size": ["interpolate", ["linear"], ["zoom"], 1, 0.4, 8, 0.62, 12, 0.78],
        "icon-allow-overlap": false
      }
    });
  }

  if (!map.getLayer(LABEL_LAYER_ID)) {
    map.addLayer({
      id: LABEL_LAYER_ID,
      type: "symbol",
      source: SOURCE_ID,
      minzoom: 5,
      layout: {
        "text-field": ["concat", "AQ ", ["to-string", ["round", ["get", "pm25"]]]],
        "text-size": 10,
        "text-offset": [0, 1.35],
        "text-allow-overlap": false
      },
      paint: {
        "text-color": "#f8fafc",
        "text-halo-color": "#07111f",
        "text-halo-width": 1
      }
    });
  }
}

function setVisibility(map: MapLibreMap, enabled: boolean) {
  [LAYER_ID, LABEL_LAYER_ID].forEach((layerId) => {
    if (map.getLayer(layerId)) {
      map.setLayoutProperty(layerId, "visibility", enabled ? "visible" : "none");
    }
  });
}

function toFeatureCollection(data: AirQualityReading[]): FeatureCollection<Point, AirQualityProperties> {
  return {
    type: "FeatureCollection",
    features: data.flatMap((reading): Feature<Point, AirQualityProperties>[] => {
      if (typeof reading.pm25 !== "number") {
        return [];
      }
      return [
        {
          type: "Feature",
          geometry: {
            type: "Point",
            coordinates: [reading.longitude, reading.latitude]
          },
          properties: {
            id: String(reading.locationId ?? `${reading.latitude}:${reading.longitude}`),
            pm25: reading.pm25,
            category: reading.category,
            icon: airQualitySymbol(reading.pm25)
          }
        }
      ];
    })
  };
}

function airQualitySymbol(pm25: number) {
  if (pm25 >= 150) return MAP_SYMBOLS.airSevere;
  if (pm25 >= 55) return MAP_SYMBOLS.airBad;
  if (pm25 >= 35) return MAP_SYMBOLS.airPoor;
  if (pm25 >= 12) return MAP_SYMBOLS.airFair;
  return MAP_SYMBOLS.airGood;
}

function emptyFeatureCollection(): FeatureCollection<Point, AirQualityProperties> {
  return {
    type: "FeatureCollection",
    features: []
  };
}
