import { useEffect, useMemo } from "react";
import { GeoJSONSource, Map as MapLibreMap, MapMouseEvent } from "maplibre-gl";
import type { Feature, FeatureCollection, Point } from "geojson";
import { useMapInstance } from "../map/useMapInstance";
import { ensureMapSymbols, MAP_SYMBOLS } from "../map/mapSymbols";
import { useMapStore } from "../../stores/mapStore";
import { EarthquakeEvent } from "../../types/api";

const SOURCE_ID = "world-monitor-earthquakes";
const CLUSTER_LAYER_ID = "earthquake-clusters";
const CLUSTER_COUNT_LAYER_ID = "earthquake-cluster-count";
const PULSE_LAYER_ID = "earthquake-pulse";
export const EARTHQUAKE_POINT_LAYER_ID = "earthquake-point";

interface EarthquakeProperties {
  id: string;
  magnitude: number;
  place?: string;
}

export function EarthquakeLayer({ enabled, data }: { enabled: boolean; data: EarthquakeEvent[] }) {
  const { map } = useMapInstance();
  const selectFeature = useMapStore((state) => state.selectFeature);
  const featuresById = useMemo(() => new Map(data.map((event) => [event.id, event])), [data]);

  useEffect(() => {
    if (!map) {
      return;
    }

    ensureSourceAndLayers(map);
    const source = map.getSource(SOURCE_ID);
    if (source && "setData" in source) {
      (source as GeoJSONSource).setData(enabled ? toFeatureCollection(data) : emptyFeatureCollection());
    }

    setLayerVisibility(map, enabled);
  }, [data, enabled, map]);

  useEffect(() => {
    if (!map || !map.getLayer(EARTHQUAKE_POINT_LAYER_ID)) {
      return undefined;
    }

    const handlePointClick = (event: MapMouseEvent) => {
      const feature = map.queryRenderedFeatures(event.point, {
        layers: [EARTHQUAKE_POINT_LAYER_ID]
      })[0];
      const id = readStringProperty(feature?.properties, "id");
      const earthquake = id ? featuresById.get(id) : undefined;
      if (earthquake) {
        map.easeTo({
          center: [earthquake.longitude, earthquake.latitude],
          zoom: Math.max(map.getZoom(), 5),
          duration: 900
        });
        selectFeature({
          kind: "earthquake",
          data: earthquake
        });
      }
    };

    const handleClusterClick = (event: MapMouseEvent) => {
      map.easeTo({
        center: event.lngLat,
        zoom: Math.min(map.getZoom() + 2.2, 12),
        duration: 700
      });
    };

    const setPointer = () => {
      map.getCanvas().style.cursor = "pointer";
    };
    const clearPointer = () => {
      map.getCanvas().style.cursor = "";
    };

    map.on("click", EARTHQUAKE_POINT_LAYER_ID, handlePointClick);
    map.on("click", CLUSTER_LAYER_ID, handleClusterClick);
    map.on("mouseenter", EARTHQUAKE_POINT_LAYER_ID, setPointer);
    map.on("mouseleave", EARTHQUAKE_POINT_LAYER_ID, clearPointer);
    map.on("mouseenter", CLUSTER_LAYER_ID, setPointer);
    map.on("mouseleave", CLUSTER_LAYER_ID, clearPointer);

    return () => {
      map.off("click", EARTHQUAKE_POINT_LAYER_ID, handlePointClick);
      map.off("click", CLUSTER_LAYER_ID, handleClusterClick);
      map.off("mouseenter", EARTHQUAKE_POINT_LAYER_ID, setPointer);
      map.off("mouseleave", EARTHQUAKE_POINT_LAYER_ID, clearPointer);
      map.off("mouseenter", CLUSTER_LAYER_ID, setPointer);
      map.off("mouseleave", CLUSTER_LAYER_ID, clearPointer);
    };
  }, [featuresById, map, selectFeature]);

  return null;
}

function ensureSourceAndLayers(map: MapLibreMap) {
  ensureMapSymbols(map);

  if (!map.getSource(SOURCE_ID)) {
    map.addSource(SOURCE_ID, {
      type: "geojson",
      data: emptyFeatureCollection(),
      cluster: true,
      clusterMaxZoom: 7,
      clusterRadius: 44
    });
  }

  if (!map.getLayer(CLUSTER_LAYER_ID)) {
    map.addLayer({
      id: CLUSTER_LAYER_ID,
      type: "symbol",
      source: SOURCE_ID,
      filter: ["has", "point_count"],
      layout: {
        "icon-image": MAP_SYMBOLS.earthquakeCluster,
        "icon-size": ["step", ["get", "point_count"], 0.72, 25, 0.92, 100, 1.12],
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
        "text-font": ["Noto Sans Regular"],
        "text-size": 11
      },
      paint: {
        "text-color": "#fff7ed",
        "text-halo-color": "#07111f",
        "text-halo-width": 1
      }
    });
  }

  if (!map.getLayer(PULSE_LAYER_ID)) {
    map.addLayer({
      id: PULSE_LAYER_ID,
      type: "circle",
      source: SOURCE_ID,
      filter: ["all", ["!", ["has", "point_count"]], [">=", ["get", "magnitude"], 5]],
      paint: {
        "circle-color": "rgba(0,0,0,0)",
        "circle-radius": ["interpolate", ["linear"], ["get", "magnitude"], 5, 12, 8, 30],
        "circle-stroke-color": ["step", ["get", "magnitude"], "#ff9f43", 6, "#ff6b6b"],
        "circle-stroke-opacity": 0.38,
        "circle-stroke-width": 2,
        "circle-blur": 0.25
      }
    });
  }

  if (!map.getLayer(EARTHQUAKE_POINT_LAYER_ID)) {
    map.addLayer({
      id: EARTHQUAKE_POINT_LAYER_ID,
      type: "symbol",
      source: SOURCE_ID,
      filter: ["!", ["has", "point_count"]],
      layout: {
        "icon-image": MAP_SYMBOLS.earthquake,
        "icon-size": ["interpolate", ["linear"], ["get", "magnitude"], 1, 0.4, 4, 0.58, 6, 0.82, 8, 1.08],
        "icon-allow-overlap": true,
        "icon-ignore-placement": true
      }
    });
  }
}

function setLayerVisibility(map: MapLibreMap, enabled: boolean) {
  [CLUSTER_LAYER_ID, CLUSTER_COUNT_LAYER_ID, PULSE_LAYER_ID, EARTHQUAKE_POINT_LAYER_ID].forEach((layerId) => {
    if (map.getLayer(layerId)) {
      map.setLayoutProperty(layerId, "visibility", enabled ? "visible" : "none");
    }
  });
}

function toFeatureCollection(data: EarthquakeEvent[]): FeatureCollection<Point, EarthquakeProperties> {
  return {
    type: "FeatureCollection",
    features: data.map(
      (event): Feature<Point, EarthquakeProperties> => ({
        type: "Feature",
        geometry: {
          type: "Point",
          coordinates: [event.longitude, event.latitude]
        },
        properties: {
          id: event.id,
          magnitude: event.magnitude ?? 0,
          place: event.place
        }
      })
    )
  };
}

function emptyFeatureCollection(): FeatureCollection<Point, EarthquakeProperties> {
  return {
    type: "FeatureCollection",
    features: []
  };
}

function readStringProperty(properties: unknown, key: string): string | undefined {
  if (!properties || typeof properties !== "object" || !(key in properties)) {
    return undefined;
  }

  const value = (properties as Record<string, unknown>)[key];
  return typeof value === "string" ? value : undefined;
}
