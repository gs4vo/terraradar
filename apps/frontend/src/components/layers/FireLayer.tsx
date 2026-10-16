import { useEffect } from "react";
import { GeoJSONSource } from "maplibre-gl";
import type { Feature, FeatureCollection, Point } from "geojson";
import { FireDetection } from "../../types/api";
import { useMapInstance } from "../map/useMapInstance";
import { ensureMapSymbols, MAP_SYMBOLS } from "../map/mapSymbols";

const SOURCE_ID = "world-monitor-fires";
const CLUSTER_LAYER_ID = "fire-clusters";
const CLUSTER_COUNT_LAYER_ID = "fire-cluster-count";
const LAYER_ID = "fire-detections";

interface FireProperties {
  id: string;
  brightness: number;
}

export function FireLayer({ enabled, data }: { enabled: boolean; data: FireDetection[] }) {
  const { map } = useMapInstance();

  useEffect(() => {
    if (!map) {
      return;
    }

    ensureMapSymbols(map);

    if (!map.getSource(SOURCE_ID)) {
      map.addSource(SOURCE_ID, {
        type: "geojson",
        data: emptyFeatureCollection(),
        cluster: true,
        clusterRadius: 36,
        clusterMaxZoom: 8
      });
    }
    if (!map.getLayer(CLUSTER_LAYER_ID)) {
      map.addLayer({
        id: CLUSTER_LAYER_ID,
        type: "symbol",
        source: SOURCE_ID,
        filter: ["has", "point_count"],
        layout: {
          "icon-image": MAP_SYMBOLS.fireCluster,
          "icon-size": ["step", ["get", "point_count"], 0.66, 20, 0.86, 100, 1.08],
          "icon-allow-overlap": true
        }
      });
    }
    if (!map.getLayer(CLUSTER_COUNT_LAYER_ID)) {
      map.addLayer({
        id: CLUSTER_COUNT_LAYER_ID,
        type: "symbol",
        source: SOURCE_ID,
        filter: ["has", "point_count"],
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          "text-size": 11,
          "text-allow-overlap": true
        },
        paint: {
          "text-color": "#fff7ed",
          "text-halo-color": "#07111f",
          "text-halo-width": 1
        }
      });
    }
    if (!map.getLayer(LAYER_ID)) {
      map.addLayer({
        id: LAYER_ID,
        type: "symbol",
        source: SOURCE_ID,
        filter: ["!", ["has", "point_count"]],
        layout: {
          "icon-image": MAP_SYMBOLS.wildfire,
          "icon-size": ["interpolate", ["linear"], ["get", "brightness"], 290, 0.42, 340, 0.62, 410, 0.85],
          "icon-allow-overlap": true,
          "icon-ignore-placement": true
        }
      });
    }
    const source = map.getSource(SOURCE_ID);
    if (source && "setData" in source) {
      (source as GeoJSONSource).setData(enabled ? toFeatureCollection(data) : emptyFeatureCollection());
    }
    [CLUSTER_LAYER_ID, CLUSTER_COUNT_LAYER_ID, LAYER_ID].forEach((layerId) => {
      map.setLayoutProperty(layerId, "visibility", enabled ? "visible" : "none");
    });
  }, [data, enabled, map]);

  return null;
}

function toFeatureCollection(data: FireDetection[]): FeatureCollection<Point, FireProperties> {
  return {
    type: "FeatureCollection",
    features: data.map((fire): Feature<Point, FireProperties> => ({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [fire.longitude, fire.latitude]
      },
      properties: {
        id: fire.id,
        brightness: fire.brightnessKelvin ?? 300
      }
    }))
  };
}

function emptyFeatureCollection(): FeatureCollection<Point, FireProperties> {
  return {
    type: "FeatureCollection",
    features: []
  };
}
