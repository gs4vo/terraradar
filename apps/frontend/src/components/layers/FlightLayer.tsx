import { useEffect, useMemo } from "react";
import { GeoJSONSource, MapMouseEvent } from "maplibre-gl";
import type { Feature, FeatureCollection, Point } from "geojson";
import { useMapStore } from "../../stores/mapStore";
import { Aircraft } from "../../types/api";
import { useMapInstance } from "../map/useMapInstance";
import { ensureMapSymbols, MAP_SYMBOLS } from "../map/mapSymbols";

const SOURCE_ID = "world-monitor-flights";
export const FLIGHT_LAYER_ID = "flight-aircraft";

interface AircraftProperties {
  id: string;
  heading: number;
}

export function FlightLayer({ enabled, data }: { enabled: boolean; data: Aircraft[] }) {
  const { map } = useMapInstance();
  const selectFeature = useMapStore((state) => state.selectFeature);
  const featuresById = useMemo(() => new Map(data.map((aircraft) => [aircraft.id, aircraft])), [data]);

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
    if (!map.getLayer(FLIGHT_LAYER_ID)) {
      map.addLayer({
        id: FLIGHT_LAYER_ID,
        type: "symbol",
        source: SOURCE_ID,
        layout: {
          "icon-image": MAP_SYMBOLS.aircraft,
          "icon-size": ["interpolate", ["linear"], ["zoom"], 1, 0.34, 8, 0.56],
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
    map.setLayoutProperty(FLIGHT_LAYER_ID, "visibility", enabled ? "visible" : "none");
  }, [data, enabled, map]);

  useEffect(() => {
    if (!map || !map.getLayer(FLIGHT_LAYER_ID)) {
      return undefined;
    }

    const handleClick = (event: MapMouseEvent) => {
      const feature = map.queryRenderedFeatures(event.point, { layers: [FLIGHT_LAYER_ID] })[0];
      const id = typeof feature?.properties?.id === "string" ? feature.properties.id : undefined;
      const aircraft = id ? featuresById.get(id) : undefined;
      if (aircraft) {
        selectFeature({ kind: "aircraft", data: aircraft });
      }
    };
    map.on("click", FLIGHT_LAYER_ID, handleClick);
    return () => {
      map.off("click", FLIGHT_LAYER_ID, handleClick);
    };
  }, [featuresById, map, selectFeature]);

  return null;
}

function toFeatureCollection(data: Aircraft[]): FeatureCollection<Point, AircraftProperties> {
  return {
    type: "FeatureCollection",
    features: data.map((aircraft): Feature<Point, AircraftProperties> => ({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [aircraft.longitude, aircraft.latitude]
      },
      properties: {
        id: aircraft.id,
        heading: aircraft.headingDegrees ?? 0
      }
    }))
  };
}

function emptyFeatureCollection(): FeatureCollection<Point, AircraftProperties> {
  return {
    type: "FeatureCollection",
    features: []
  };
}
