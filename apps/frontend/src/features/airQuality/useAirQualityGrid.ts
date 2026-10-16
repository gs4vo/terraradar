import { useQuery } from "@tanstack/react-query";
import { getAirQuality } from "../../services/api";
import { AirQualityReading, BoundingBox } from "../../types/api";
import { bboxToQueryKey, isUsableBBox, snapBBoxForQuery } from "../../utils/map";

export function useAirQualityGrid(bbox: BoundingBox | undefined, enabled: boolean) {
  const queryBBox = snapBBoxForQuery(bbox, 5);
  return useQuery({
    queryKey: ["air-quality-grid", bboxToQueryKey(queryBBox)],
    queryFn: async ({ signal }) => {
      const points = sampleBBox(queryBBox!);
      const results = await Promise.allSettled(
        points.map((point) => getAirQuality(point.lat, point.lon, signal))
      );
      const readings = results.flatMap((result): AirQualityReading[] =>
        result.status === "fulfilled" ? [result.value] : []
      );
      const seen = new Set<string>();
      return readings.filter((reading) => {
        const key = String(reading.locationId ?? `${reading.latitude}:${reading.longitude}`);
        if (seen.has(key)) {
          return false;
        }
        seen.add(key);
        return true;
      });
    },
    enabled: enabled && isUsableBBox(queryBBox),
    staleTime: 600_000,
    gcTime: 30 * 60_000,
    placeholderData: (previousData) => previousData
  });
}

function sampleBBox(bbox: BoundingBox) {
  const latSpan = Math.max(0.1, bbox.north - bbox.south);
  const lonSpan = Math.max(0.1, bbox.east - bbox.west);
  const rows = 3;
  const cols = 3;
  const points: Array<{ lat: number; lon: number }> = [];

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      points.push({
        lat: bbox.south + (latSpan * (row + 0.5)) / rows,
        lon: bbox.west + (lonSpan * (col + 0.5)) / cols
      });
    }
  }

  return points;
}
