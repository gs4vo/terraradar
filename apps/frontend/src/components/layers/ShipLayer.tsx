import { useEffect } from "react";
import { GeoJSONSource } from "maplibre-gl";
import type { Feature, FeatureCollection, Point } from "geojson";
import { Vessel } from "../../types/api";
import { useMapInstance } from "../map/useMapInstance";
import { ensureMapSymbols, MAP_SYMBOLS } from "../map/mapSymbols";

const SOURCE_ID = "terra-radar-ships";
const LAYER_ID = "ship-positions";

interface ShipProperties {
  id: string;
  heading: number;
}

export function ShipLayer({ enabled, data }: { enabled: boolean; data: Vessel[] }) {
  const { map } = useMapInstance();

  useEffect(() => {
    if (!map) {
      return;
    }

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
          "icon-image": MAP_SYMBOLS.ship,
          "icon-size": ["interpolate", ["linear"], ["zoom"], 3, 0.38, 8, 0.66, 14, 0.85],
          "icon-rotate": ["get", "heading"],
          "icon-rotation-alignment": "map",
          "icon-allow-overlap": true,
          "icon-ignore-placement": true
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

function toFeatureCollection(data: Vessel[]): FeatureCollection<Point, ShipProperties> {
  return {
    type: "FeatureCollection",
    features: data.map(
      (vessel): Feature<Point, ShipProperties> => ({
        type: "Feature",
        geometry: {
          type: "Point",
          coordinates: [vessel.longitude, vessel.latitude]
        },
        properties: {
          id: vessel.id,
          heading: vessel.headingDegrees ?? vessel.courseDegrees ?? 0
        }
      })
    )
  };
}

function emptyFeatureCollection(): FeatureCollection<Point, ShipProperties> {
  return {
    type: "FeatureCollection",
    features: []
  };
}
