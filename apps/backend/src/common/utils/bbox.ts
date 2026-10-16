import { BBoxQueryDto } from "../dto/bbox-query.dto";

export interface BoundingBox {
  south: number;
  north: number;
  west: number;
  east: number;
}

export function normalizeBBox(input: BBoxQueryDto): BoundingBox {
  return {
    south: Math.max(-90, Math.min(input.south, input.north)),
    north: Math.min(90, Math.max(input.south, input.north)),
    west: Math.max(-180, Math.min(input.west, input.east)),
    east: Math.min(180, Math.max(input.west, input.east))
  };
}

export function bboxCacheKey(prefix: string, bbox: BoundingBox, precision = 2): string {
  return [
    prefix,
    bbox.south.toFixed(precision),
    bbox.north.toFixed(precision),
    bbox.west.toFixed(precision),
    bbox.east.toFixed(precision)
  ].join(":");
}

export function eonetBBoxParam(bbox: BoundingBox): string {
  return [bbox.west, bbox.north, bbox.east, bbox.south].map((value) => value.toFixed(4)).join(",");
}
