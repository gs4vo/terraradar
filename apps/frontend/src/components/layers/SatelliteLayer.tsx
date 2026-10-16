import { useEffect, useMemo } from "react";
import { GeoJSONSource, MapMouseEvent } from "maplibre-gl";
import type { Feature, FeatureCollection, Point } from "geojson";
import { useMapStore } from "../../stores/mapStore";
import { SatellitePosition } from "../../types/api";
import { useMapInstance } from "../map/useMapInstance";
import { ensureMapSymbols, MAP_SYMBOLS } from "../map/mapSymbols";

const SOURCE_ID = "world-monitor-satellites";
const LAYER_ID = "satellite-points";

interface SatelliteProperties {
  id: string;
  name: string;
}

export function SatelliteLayer({ enabled, data }: { enabled: boolean; data: SatellitePosition[] }) {
  const { map } = useMapInstance();
  const selectFeature = useMapStore((state) => state.selectFeature);
  const featuresById = useMemo(() => new Map(data.map((satellite) => [satellite.id, satellite])), [data]);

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
          "icon-image": MAP_SYMBOLS.satellite,
          "icon-size": ["interpolate", ["linear"], ["zoom"], 1, 0.42, 7, 0.7],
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

  useEffect(() => {
    if (!map || !map.getLayer(LAYER_ID)) {
      return undefined;
    }
    const handleClick = (event: MapMouseEvent) => {
      const feature = map.queryRenderedFeatures(event.point, { layers: [LAYER_ID] })[0];
      const id = typeof feature?.properties?.id === "string" ? feature.properties.id : undefined;
      const satellite = id ? featuresById.get(id) : undefined;
      if (satellite) {
        selectFeature({ kind: "satellite", data: satellite });
      }
    };
    map.on("click", LAYER_ID, handleClick);
    return () => {
      map.off("click", LAYER_ID, handleClick);
    };
  }, [featuresById, map, selectFeature]);

  return null;
}

function toFeatureCollection(data: SatellitePosition[]): FeatureCollection<Point, SatelliteProperties> {
  return {
    type: "FeatureCollection",
    features: data.map((satellite): Feature<Point, SatelliteProperties> => ({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [satellite.longitude, satellite.latitude]
      },
      properties: {
        id: satellite.id,
        name: satellite.name
      }
    }))
  };
}

function emptyFeatureCollection(): FeatureCollection<Point, SatelliteProperties> {
  return {
    type: "FeatureCollection",
    features: []
  };
}
