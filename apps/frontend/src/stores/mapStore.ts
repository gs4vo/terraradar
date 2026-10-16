import { create } from "zustand";
import { BoundingBox, Coordinates } from "../types/api";
import { SelectedFeature, SelectedLocation } from "../types/selection";
import { worldBBox } from "../utils/map";

export interface CameraState {
  zoom: number;
  bearing: number;
  pitch: number;
  center: Coordinates;
}

interface MapStore {
  bbox: BoundingBox;
  camera: CameraState;
  cursor?: Coordinates;
  selectedLocation?: SelectedLocation;
  selectedFeature?: SelectedFeature;
  setBBox: (bbox: BoundingBox) => void;
  setCamera: (camera: CameraState) => void;
  setCursor: (cursor?: Coordinates) => void;
  selectLocation: (location: SelectedLocation) => void;
  selectFeature: (feature: SelectedFeature) => void;
  clearSelection: () => void;
}

export const useMapStore = create<MapStore>((set) => ({
  bbox: worldBBox(),
  camera: {
    zoom: 1.2,
    bearing: 0,
    pitch: 0,
    center: {
      lat: 15,
      lon: 0
    }
  },
  setBBox: (bbox) => set({ bbox }),
  setCamera: (camera) => set({ camera }),
  setCursor: (cursor) => set({ cursor }),
  selectLocation: (location) => set({ selectedLocation: location, selectedFeature: undefined }),
  selectFeature: (feature) => set({ selectedFeature: feature, selectedLocation: undefined }),
  clearSelection: () => set({ selectedFeature: undefined, selectedLocation: undefined })
}));
