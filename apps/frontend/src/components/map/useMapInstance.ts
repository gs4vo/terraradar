import { useContext } from "react";
import { MapContext } from "./mapContext";

export function useMapInstance() {
  const context = useContext(MapContext);
  if (!context) {
    throw new Error("useMapInstance must be used inside MapProvider");
  }

  return context;
}
