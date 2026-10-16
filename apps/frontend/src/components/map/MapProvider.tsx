import { Map } from "maplibre-gl";
import { ReactNode, useMemo, useState } from "react";
import { MapContext } from "./mapContext";

interface MapContextValue {
  map: Map | null;
  setMap: (map: Map | null) => void;
}

export function MapProvider({ children }: { children: ReactNode }) {
  const [map, setMap] = useState<Map | null>(null);
  const value = useMemo(() => ({ map, setMap }), [map]);

  return <MapContext.Provider value={value}>{children}</MapContext.Provider>;
}

export type { MapContextValue };
