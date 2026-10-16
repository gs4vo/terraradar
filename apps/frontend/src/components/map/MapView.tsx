import * as maplibregl from "maplibre-gl";
import type { DataDrivenPropertyValueSpecification } from "@maplibre/maplibre-gl-style-spec";
import { MapMouseEvent, MapOptions } from "maplibre-gl";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import { ReactNode, useEffect, useRef, useState } from "react";
import { useMapStore } from "../../stores/mapStore";
import { BoundingBox } from "../../types/api";
import { useMapInstance } from "./useMapInstance";

const MAP_STYLE_URL = import.meta.env.VITE_MAP_STYLE_URL ?? "https://tiles.openfreemap.org/styles/dark";
const MAP_PROJECTION = import.meta.env.VITE_MAP_PROJECTION ?? "mercator";
const INTERACTIVE_LAYER_IDS = ["earthquake-point", "event-point", "flight-aircraft", "satellite-points"];

maplibregl.setWorkerUrl(maplibreWorkerUrl);

export function MapView({ children }: { children?: ReactNode }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { setMap } = useMapInstance();
  const setBBox = useMapStore((state) => state.setBBox);
  const setCamera = useMapStore((state) => state.setCamera);
  const setCursor = useMapStore((state) => state.setCursor);
  const selectLocation = useMapStore((state) => state.selectLocation);
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    if (!containerRef.current) {
      return undefined;
    }

    const initialCamera = useMapStore.getState().camera;
    const options: MapOptions = {
      container: containerRef.current,
      style: MAP_STYLE_URL,
      center: [initialCamera.center.lon, initialCamera.center.lat],
      zoom: initialCamera.zoom,
      minZoom: 0.75,
      maxZoom: 18,
      pitch: initialCamera.pitch,
      bearing: initialCamera.bearing,
      attributionControl: false,
      cooperativeGestures: false,
      fadeDuration: 0,
      renderWorldCopies: true
    };

    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map(options);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Não foi possível iniciar o mapa WebGL.";
      window.setTimeout(() => setMapError(message), 0);
      return undefined;
    }
    map.addControl(
      new maplibregl.NavigationControl({
        visualizePitch: true
      }),
      "top-right"
    );
    map.addControl(
      new maplibregl.AttributionControl({
        compact: true,
        customAttribution: ["© Colaboradores do OpenStreetMap", "OpenFreeMap"]
      }),
      "bottom-right"
    );
    map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");

    const syncCamera = () => {
      const bounds = map.getBounds();
      const center = map.getCenter();
      setBBox(boundsToBBox(bounds));
      setCamera({
        zoom: map.getZoom(),
        bearing: map.getBearing(),
        pitch: map.getPitch(),
        center: {
          lat: center.lat,
          lon: center.lng
        }
      });
    };

    const handleMapClick = (event: MapMouseEvent) => {
      const layers = INTERACTIVE_LAYER_IDS.filter((id) => Boolean(map.getLayer(id)));
      const features = layers.length > 0 ? map.queryRenderedFeatures(event.point, { layers }) : [];
      if (features.length > 0) {
        return;
      }

      selectLocation({
        kind: "location",
        lat: event.lngLat.lat,
        lon: normalizeLongitude(event.lngLat.lng)
      });
    };

    map.on("load", () => {
      localizeMapLabels(map);
      if (MAP_PROJECTION === "globe") {
        map.setProjection({
          type: "globe"
        });
      }
      setMap(map);
      syncCamera();
    });
    map.on("moveend", syncCamera);
    map.on("mousemove", (event: MapMouseEvent) => {
      setCursor({
        lat: event.lngLat.lat,
        lon: normalizeLongitude(event.lngLat.lng)
      });
    });
    map.on("mouseout", () => setCursor(undefined));
    map.on("click", handleMapClick);
    map.on("error", (event) => {
      const message = event.error?.message ?? "Não foi possível carregar o estilo do mapa.";
      setMapError(message);
    });

    return () => {
      setMap(null);
      map.remove();
    };
  }, [selectLocation, setBBox, setCamera, setCursor, setMap]);

  return (
    <div className="absolute inset-0 overflow-hidden bg-command-950">
      <div ref={containerRef} className="h-full w-full" aria-label="Mapa-múndi interativo" />
      {children}
      {mapError ? (
        <div className="absolute left-1/2 top-[8.75rem] z-30 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-2xl border border-red-300/30 bg-[#0a111d]/95 px-4 py-3 text-sm text-slate-100 shadow-2xl backdrop-blur-xl md:top-24 md:max-w-md">
          {mapError}
        </div>
      ) : null}
    </div>
  );
}

function boundsToBBox(bounds: maplibregl.LngLatBounds): BoundingBox {
  const west = normalizeLongitude(Math.max(-180, bounds.getWest()));
  const east = normalizeLongitude(Math.min(180, bounds.getEast()));

  return {
    south: Math.max(-85, bounds.getSouth()),
    north: Math.min(85, bounds.getNorth()),
    west: Math.min(west, east),
    east: Math.max(west, east)
  };
}

function normalizeLongitude(value: number) {
  const normalized = ((((value + 180) % 360) + 360) % 360) - 180;
  return Number.isFinite(normalized) ? normalized : value;
}

function localizeMapLabels(map: maplibregl.Map) {
  map.getStyle().layers?.forEach((layer) => {
    if (layer.type !== "symbol") {
      return;
    }

    const textField = map.getLayoutProperty(layer.id, "text-field");
    if (textField !== undefined) {
      map.setLayoutProperty(layer.id, "text-field", localizeLabelExpression(textField));
    }
  });
}

function localizeLabelExpression(value: unknown): DataDrivenPropertyValueSpecification<string> {
  if (!Array.isArray(value)) {
    return value as DataDrivenPropertyValueSpecification<string>;
  }

  if (value[0] === "get" && value[1] === "name") {
    return ["coalesce", ["get", "name:pt"], value] as unknown as DataDrivenPropertyValueSpecification<string>;
  }

  if (value[0] === "get" && (value[1] === "name:en" || value[1] === "name_en")) {
    return ["coalesce", ["get", "name:pt"], ["get", "name"], value] as unknown as DataDrivenPropertyValueSpecification<string>;
  }

  return value.map(localizeLabelExpression) as unknown as DataDrivenPropertyValueSpecification<string>;
}
