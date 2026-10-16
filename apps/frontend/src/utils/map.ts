import { BoundingBox } from "../types/api";

export function bboxToQueryKey(bbox?: BoundingBox) {
  if (!bbox) {
    return "no-bbox";
  }

  return [bbox.south, bbox.north, bbox.west, bbox.east].map((value) => value.toFixed(1)).join(":");
}

export function snapBBoxForQuery(bbox?: BoundingBox, step = 1): BoundingBox | undefined {
  if (!bbox) {
    return undefined;
  }

  return {
    south: Math.max(-90, Math.floor(bbox.south / step) * step),
    north: Math.min(90, Math.ceil(bbox.north / step) * step),
    west: Math.max(-180, Math.floor(bbox.west / step) * step),
    east: Math.min(180, Math.ceil(bbox.east / step) * step)
  };
}

export function worldBBox(): BoundingBox {
  return {
    south: -85,
    north: 85,
    west: -180,
    east: 180
  };
}

export function isUsableBBox(bbox?: BoundingBox): bbox is BoundingBox {
  return Boolean(
    bbox &&
      Number.isFinite(bbox.south) &&
      Number.isFinite(bbox.north) &&
      Number.isFinite(bbox.west) &&
      Number.isFinite(bbox.east) &&
      bbox.north > bbox.south &&
      bbox.east > bbox.west
  );
}
