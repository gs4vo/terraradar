import { useEffect } from "react";
import { GeoJSONSource } from "maplibre-gl";
import type { Feature, FeatureCollection, Point } from "geojson";
import { GlobalEvent } from "../../types/api";
import { useMapInstance } from "../map/useMapInstance";
import { ensureMapSymbols, MAP_SYMBOLS } from "../map/mapSymbols";

type NaturalCategory = "volcanoes" | "floods";

interface NaturalProperties {
  id: string;
}

export function NaturalEventLayer({
  category,
  enabled,
  data
}: {
  category: NaturalCategory;
  enabled: boolean;
  data: GlobalEvent[];
}) {
  const { map } = useMapInstance();
  const sourceId = `terra-radar-${category}`;
  const clusterId = `${category}-clusters`;
  const countId = `${category}-cluster-count`;
  const pointId = `${category}-points`;
  const symbol = category === "volcanoes" ? MAP_SYMBOLS.volcano : MAP_SYMBOLS.flood;

  useEffect(() => {
    if (!map) {
      return;
    }

    ensureMapSymbols(map);
    if (!map.getSource(sourceId)) {
      map.addSource(sourceId, {
        type: "geojson",
        data: emptyFeatureCollection(),
        cluster: true,
        clusterRadius: 38,
        clusterMaxZoom: 5
      });
    }
    if (!map.getLayer(clusterId)) {
      map.addLayer({
        id: clusterId,
        type: "symbol",
        source: sourceId,
        filter: ["has", "point_count"],
        layout: {
          "icon-image": MAP_SYMBOLS.eventCluster,
          "icon-size": ["step", ["get", "point_count"], 0.62, 20, 0.78, 80, 0.98],
          "icon-allow-overlap": true
        }
      });
    }
    if (!map.getLayer(countId)) {
      map.addLayer({
        id: countId,
        type: "symbol",
        source: sourceId,
        filter: ["has", "point_count"],
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          "text-size": 10,
          "text-allow-overlap": true
        },
        paint: {
          "text-color": "#e8f8ff",
          "text-halo-color": "#07111f",
          "text-halo-width": 1
        }
      });
    }
    if (!map.getLayer(pointId)) {
      map.addLayer({
        id: pointId,
        type: "symbol",
        source: sourceId,
        filter: ["!", ["has", "point_count"]],
        layout: {
          "icon-image": symbol,
          "icon-size": ["interpolate", ["linear"], ["zoom"], 1, 0.45, 6, 0.7, 12, 0.9],
          "icon-allow-overlap": true,
          "icon-ignore-placement": true
        }
      });
    }

    const source = map.getSource(sourceId);
    if (source && "setData" in source) {
      (source as GeoJSONSource).setData(enabled ? toFeatureCollection(data) : emptyFeatureCollection());
    }
    [clusterId, countId, pointId].forEach((layerId) => {
      map.setLayoutProperty(layerId, "visibility", enabled ? "visible" : "none");
    });
  }, [category, clusterId, countId, data, enabled, map, pointId, sourceId, symbol]);

  return null;
}

function toFeatureCollection(data: GlobalEvent[]): FeatureCollection<Point, NaturalProperties> {
  return {
    type: "FeatureCollection",
    features: data.map(
      (event): Feature<Point, NaturalProperties> => ({
        type: "Feature",
        geometry: {
          type: "Point",
          coordinates: [event.longitude, event.latitude]
        },
        properties: {
          id: event.id
        }
      })
    )
  };
}

function emptyFeatureCollection(): FeatureCollection<Point, NaturalProperties> {
  return {
    type: "FeatureCollection",
    features: []
  };
}
