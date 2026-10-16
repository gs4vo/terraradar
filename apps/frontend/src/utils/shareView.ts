import type { CameraState } from "../stores/mapStore";
import { useMapStore } from "../stores/mapStore";
import {
  EarthquakeMagnitudeFilter,
  EarthquakePeriod,
  LayerId,
  useLayerStore
} from "../stores/layerStore";

const SHARE_VERSION = "1";
const MAGNITUDE_FILTERS: readonly EarthquakeMagnitudeFilter[] = ["all", "2", "4", "5", "6"];
const PERIOD_FILTERS: readonly EarthquakePeriod[] = ["hour", "24h", "7d", "30d"];

export interface ShareViewInput {
  camera: CameraState;
  enabledLayers: Record<LayerId, boolean>;
  earthquakeMagnitude: EarthquakeMagnitudeFilter;
  earthquakePeriod: EarthquakePeriod;
}

const layerIds = Object.keys(useLayerStore.getState().enabledLayers) as LayerId[];

export function createShareUrl(input: ShareViewInput, href = window.location.href) {
  const url = new URL(href);
  url.search = "";
  url.hash = "";

  url.searchParams.set("share", SHARE_VERSION);
  url.searchParams.set("lat", input.camera.center.lat.toFixed(5));
  url.searchParams.set("lon", normalizeLongitude(input.camera.center.lon).toFixed(5));
  url.searchParams.set("zoom", input.camera.zoom.toFixed(2));
  url.searchParams.set("bearing", input.camera.bearing.toFixed(1));
  url.searchParams.set("pitch", input.camera.pitch.toFixed(1));
  url.searchParams.set(
    "layers",
    layerIds.filter((id) => input.enabledLayers[id]).join(",")
  );
  url.searchParams.set("mag", input.earthquakeMagnitude);
  url.searchParams.set("period", input.earthquakePeriod);

  return url.toString();
}

export function restoreSharedViewFromUrl(href = window.location.href) {
  const params = new URL(href).searchParams;
  const hasSharedState = params.get("share") === SHARE_VERSION || ["lat", "lon", "zoom", "layers", "mag", "period"].some((key) => params.has(key));

  if (!hasSharedState) {
    return false;
  }

  restoreCamera(params);
  restoreLayers(params);
  restoreFilters(params);

  return true;
}

function restoreCamera(params: URLSearchParams) {
  const currentCamera = useMapStore.getState().camera;
  const lat = readNumber(params.get("lat"), -90, 90);
  const lon = readNumber(params.get("lon"), -180, 180);
  const zoom = readNumber(params.get("zoom"), 0.75, 18);
  const bearing = readNumber(params.get("bearing"), -360, 360);
  const pitch = readNumber(params.get("pitch"), 0, 85);

  if ([lat, lon, zoom, bearing, pitch].every((value) => value === undefined)) {
    return;
  }

  useMapStore.setState({
    camera: {
      ...currentCamera,
      ...(lat === undefined || lon === undefined
        ? {}
        : {
            center: {
              lat,
              lon
            }
          }),
      ...(zoom === undefined ? {} : { zoom }),
      ...(bearing === undefined ? {} : { bearing }),
      ...(pitch === undefined ? {} : { pitch })
    }
  });
}

function restoreLayers(params: URLSearchParams) {
  if (!params.has("layers")) {
    return;
  }

  const activeLayers = new Set(
    (params.get("layers") ?? "")
      .split(",")
      .filter((id): id is LayerId => layerIds.includes(id as LayerId))
  );
  const enabledLayers = layerIds.reduce<Record<LayerId, boolean>>((layers, id) => {
    layers[id] = activeLayers.has(id);
    return layers;
  }, {} as Record<LayerId, boolean>);

  useLayerStore.getState().setEnabledLayers(enabledLayers);
}

function restoreFilters(params: URLSearchParams) {
  const magnitude = params.get("mag");
  if (isMagnitudeFilter(magnitude)) {
    useLayerStore.getState().setEarthquakeMagnitude(magnitude);
  }

  const period = params.get("period");
  if (isPeriodFilter(period)) {
    useLayerStore.getState().setEarthquakePeriod(period);
  }
}

function isMagnitudeFilter(value: string | null): value is EarthquakeMagnitudeFilter {
  return value !== null && MAGNITUDE_FILTERS.includes(value as EarthquakeMagnitudeFilter);
}

function isPeriodFilter(value: string | null): value is EarthquakePeriod {
  return value !== null && PERIOD_FILTERS.includes(value as EarthquakePeriod);
}

function readNumber(value: string | null, min: number, max: number) {
  if (value === null) {
    return undefined;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= min && parsed <= max ? parsed : undefined;
}

function normalizeLongitude(value: number) {
  return ((((value + 180) % 360) + 360) % 360) - 180;
}
