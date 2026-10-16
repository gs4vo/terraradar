import { createContext } from "react";
import type { MapContextValue } from "./MapProvider";

export const MapContext = createContext<MapContextValue | null>(null);
