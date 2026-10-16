import { Coordinates } from "./api";
import { Aircraft, FireDetection, SatellitePosition, EarthquakeEvent, GlobalEvent, NowEvent } from "./api";

export type SelectedFeature =
  | {
      kind: "earthquake";
      data: EarthquakeEvent;
    }
  | {
      kind: "globalEvent";
      data: GlobalEvent;
    }
  | {
      kind: "now";
      data: NowEvent;
    }
  | {
      kind: "aircraft";
      data: Aircraft;
    }
  | {
      kind: "fire";
      data: FireDetection;
    }
  | {
      kind: "satellite";
      data: SatellitePosition;
    };

export interface SelectedLocation extends Coordinates {
  kind: "location";
}
