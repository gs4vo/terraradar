import { useEffect, useMemo } from "react";
import { GeoJSONSource, Map as MapLibreMap, MapMouseEvent } from "maplibre-gl";
import type { Feature, FeatureCollection, Point } from "geojson";
import { useMapInstance } from "../map/useMapInstance";
import { ensureMapSymbols, eventSymbolForCategory, MAP_SYMBOLS } from "../map/mapSymbols";
import { useMapStore } from "../../stores/mapStore";
import { GlobalEvent } from "../../types/api";

const SOURCE_ID = "world-monitor-events";
const CLUSTER_LAYER_ID = "event-clusters";
const CLUSTER_COUNT_LAYER_ID = "event-cluster-count";
export const EVENT_POINT_LAYER_ID = "event-point";

interface EventProperties {
  id: string;
  category?: string;
  icon: string;
}

export function GlobalEventsLayer({ enabled, data }: { enabled: boolean; data: GlobalEvent[] }) {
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
    if (!map || !map.getLayer(EVENT_POINT_LAYER_ID)) {
      return undefined;
    }

    const handlePointClick = (event: MapMouseEvent) => {
      const feature = map.queryRenderedFeatures(event.point, {
        layers: [EVENT_POINT_LAYER_ID]
      })[0];
      const id = readStringProperty(feature?.properties, "id");
      const globalEvent = id ? featuresById.get(id) : undefined;
      if (globalEvent) {
        map.easeTo({
          center: [globalEvent.longitude, globalEvent.latitude],
          zoom: Math.max(map.getZoom(), 4.5),
          duration: 900
        });
        selectFeature({
          kind: "globalEvent",
          data: globalEvent
        });
      }
    };

    const handleClusterClick = (event: MapMouseEvent) => {
      map.easeTo({
        center: event.lngLat,
        zoom: Math.min(map.getZoom() + 2, 11),
        duration: 700
      });
    };

    const setPointer = () => {
      map.getCanvas().style.cursor = "pointer";
    };
    const clearPointer = () => {
      map.getCanvas().style.cursor = "";
    };

    map.on("click", EVENT_POINT_LAYER_ID, handlePointClick);
    map.on("click", CLUSTER_LAYER_ID, handleClusterClick);
    map.on("mouseenter", EVENT_POINT_LAYER_ID, setPointer);
    map.on("mouseleave", EVENT_POINT_LAYER_ID, clearPointer);
    map.on("mouseenter", CLUSTER_LAYER_ID, setPointer);
    map.on("mouseleave", CLUSTER_LAYER_ID, clearPointer);

    return () => {
      map.off("click", EVENT_POINT_LAYER_ID, handlePointClick);
      map.off("click", CLUSTER_LAYER_ID, handleClusterClick);
      map.off("mouseenter", EVENT_POINT_LAYER_ID, setPointer);
      map.off("mouseleave", EVENT_POINT_LAYER_ID, clearPointer);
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
      clusterMaxZoom: 6,
      clusterRadius: 42
    });
  }

  if (!map.getLayer(CLUSTER_LAYER_ID)) {
    map.addLayer({
      id: CLUSTER_LAYER_ID,
      type: "symbol",
      source: SOURCE_ID,
      filter: ["has", "point_count"],
      layout: {
        "icon-image": MAP_SYMBOLS.eventCluster,
        "icon-size": ["step", ["get", "point_count"], 0.68, 20, 0.88, 75, 1.08],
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
        "text-color": "#e8f8ff",
        "text-halo-color": "#07111f",
        "text-halo-width": 1
      }
    });
  }

  if (!map.getLayer(EVENT_POINT_LAYER_ID)) {
    map.addLayer({
      id: EVENT_POINT_LAYER_ID,
      type: "symbol",
      source: SOURCE_ID,
      filter: ["!", ["has", "point_count"]],
      layout: {
        "icon-image": ["get", "icon"],
        "icon-size": ["interpolate", ["linear"], ["zoom"], 1, 0.48, 5, 0.68, 10, 0.9],
        "icon-allow-overlap": true,
        "icon-ignore-placement": true
      }
    });
  }
}

function setLayerVisibility(map: MapLibreMap, enabled: boolean) {
  [CLUSTER_LAYER_ID, CLUSTER_COUNT_LAYER_ID, EVENT_POINT_LAYER_ID].forEach((layerId) => {
    if (map.getLayer(layerId)) {
      map.setLayoutProperty(layerId, "visibility", enabled ? "visible" : "none");
    }
  });
}

function toFeatureCollection(data: GlobalEvent[]): FeatureCollection<Point, EventProperties> {
  return {
    type: "FeatureCollection",
    features: data.map(
      (event): Feature<Point, EventProperties> => ({
        type: "Feature",
        geometry: {
          type: "Point",
          coordinates: [event.longitude, event.latitude]
        },
        properties: {
          id: event.id,
          category: event.categories[0],
          icon: eventSymbolForCategory(event.categories[0])
        }
      })
    )
  };
}

function emptyFeatureCollection(): FeatureCollection<Point, EventProperties> {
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
