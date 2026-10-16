import { useEffect } from "react";
import { GeoJSONSource } from "maplibre-gl";
import type { Feature, FeatureCollection, LineString } from "geojson";
import { TrafficFlow } from "../../types/api";
import { useMapInstance } from "../map/useMapInstance";

const SOURCE_ID = "terra-radar-traffic";
const LAYER_ID = "traffic-flow";

interface TrafficProperties {
  id: string;
  jamFactor: number;
  speedKmh?: number;
  roadName?: string;
}

export function TrafficLayer({ enabled, data }: { enabled: boolean; data: TrafficFlow[] }) {
  const { map } = useMapInstance();

  useEffect(() => {
    if (!map) {
      return;
    }

    if (!map.getSource(SOURCE_ID)) {
      map.addSource(SOURCE_ID, {
        type: "geojson",
        data: emptyFeatureCollection()
      });
    }
    if (!map.getLayer(LAYER_ID)) {
      map.addLayer({
        id: LAYER_ID,
        type: "line",
        source: SOURCE_ID,
        layout: {
          "line-cap": "round",
          "line-join": "round"
        },
        paint: {
          "line-color": [
            "interpolate",
            ["linear"],
            ["coalesce", ["get", "jamFactor"], 0],
            0,
            "#52d49a",
            2.5,
            "#cfe06d",
            5,
            "#f4c15d",
            7.5,
            "#ff8a59",
            10,
            "#ed5c70"
          ],
          "line-width": ["interpolate", ["linear"], ["zoom"], 4, 1.5, 8, 4.5, 14, 8],
          "line-opacity": 0.88
        }
      });
    }

    const source = map.getSource(SOURCE_ID);
    if (source && "setData" in source) {
      (source as GeoJSONSource).setData(enabled ? toFeatureCollection(data) : emptyFeatureCollection());
    }
    map.setLayoutProperty(LAYER_ID, "visibility", enabled ? "visible" : "none");
  }, [data, enabled, map]);

  return null;
}

function toFeatureCollection(data: TrafficFlow[]): FeatureCollection<LineString, TrafficProperties> {
  return {
    type: "FeatureCollection",
    features: data
      .filter((flow) => flow.coordinates.length >= 2)
      .map(
        (flow): Feature<LineString, TrafficProperties> => ({
          type: "Feature",
          geometry: {
            type: "LineString",
            coordinates: flow.coordinates
          },
          properties: {
            id: flow.id,
            jamFactor: flow.jamFactor ?? 0,
            speedKmh: flow.speedKmh,
            roadName: flow.roadName
          }
        })
      )
  };
}

function emptyFeatureCollection(): FeatureCollection<LineString, TrafficProperties> {
  return {
    type: "FeatureCollection",
    features: []
  };
}
