import { create } from "zustand";

export type LayerId =
  | "weather"
  | "temperature"
  | "rain"
  | "wind"
  | "airQuality"
  | "traffic"
  | "flights"
  | "ships"
  | "earthquakes"
  | "wildfires"
  | "volcanoes"
  | "floods"
  | "satellites"
  | "iss"
  | "globalEvents"
  | "countryInfo";

export type EarthquakeMagnitudeFilter = "all" | "2" | "4" | "5" | "6";
export type EarthquakePeriod = "hour" | "24h" | "7d" | "30d";

interface LayerState {
  panelOpen: boolean;
  enabledLayers: Record<LayerId, boolean>;
  earthquakeMagnitude: EarthquakeMagnitudeFilter;
  earthquakePeriod: EarthquakePeriod;
  togglePanel: () => void;
  setPanelOpen: (open: boolean) => void;
  toggleLayer: (id: LayerId) => void;
  setLayerEnabled: (id: LayerId, enabled: boolean) => void;
  setEnabledLayers: (enabledLayers: Record<LayerId, boolean>) => void;
  setEarthquakeMagnitude: (value: EarthquakeMagnitudeFilter) => void;
  setEarthquakePeriod: (value: EarthquakePeriod) => void;
}

export const useLayerStore = create<LayerState>((set) => ({
  panelOpen: false,
  enabledLayers: {
    weather: true,
    temperature: false,
    rain: false,
    wind: false,
    airQuality: false,
    traffic: false,
    flights: false,
    ships: false,
    earthquakes: false,
    wildfires: false,
    volcanoes: false,
    floods: false,
    satellites: false,
    iss: false,
    globalEvents: true,
    countryInfo: true
  },
  earthquakeMagnitude: "4",
  earthquakePeriod: "7d",
  togglePanel: () => set((state) => ({ panelOpen: !state.panelOpen })),
  setPanelOpen: (open) => set({ panelOpen: open }),
  toggleLayer: (id) =>
    set((state) => ({
      enabledLayers: {
        ...state.enabledLayers,
        [id]: !state.enabledLayers[id]
      }
    })),
  setLayerEnabled: (id, enabled) =>
    set((state) => ({
      enabledLayers: {
        ...state.enabledLayers,
        [id]: enabled
      }
    })),
  setEnabledLayers: (enabledLayers) => set({ enabledLayers }),
  setEarthquakeMagnitude: (value) => set({ earthquakeMagnitude: value }),
  setEarthquakePeriod: (value) => set({ earthquakePeriod: value })
}));
