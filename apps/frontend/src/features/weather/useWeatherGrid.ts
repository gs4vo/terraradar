import { useQuery } from "@tanstack/react-query";
import { getWeather } from "../../services/api";
import { BoundingBox, WeatherConditions } from "../../types/api";
import { bboxToQueryKey, isUsableBBox, snapBBoxForQuery } from "../../utils/map";

export interface WeatherGridPoint extends WeatherConditions {
  id: string;
}

export function useWeatherGrid(bbox: BoundingBox | undefined, enabled: boolean) {
  const queryBBox = snapBBoxForQuery(bbox, 4);
  return useQuery({
    queryKey: ["weather-grid", bboxToQueryKey(queryBBox)],
    queryFn: async ({ signal }) => {
      const points = sampleBBox(queryBBox!);
      const results = await Promise.allSettled(
        points.map((point) => getWeather(point.lat, point.lon, signal))
      );

      return results.flatMap((result, index): WeatherGridPoint[] =>
        result.status === "fulfilled"
          ? [
              {
                ...result.value,
                id: `${points[index]?.lat}:${points[index]?.lon}`
              }
            ]
          : []
      );
    },
    enabled: enabled && isUsableBBox(queryBBox),
    staleTime: 300_000,
    gcTime: 20 * 60_000,
    placeholderData: (previousData) => previousData
  });
}

function sampleBBox(bbox: BoundingBox) {
  const latSpan = Math.max(0.1, bbox.north - bbox.south);
  const lonSpan = Math.max(0.1, bbox.east - bbox.west);
  // Keep the map responsive while still giving the visual layers enough anchors
  // for a readable interpolation. A sparse grid also avoids a burst of provider calls
  // every time the camera settles.
  const rows = latSpan > 60 ? 2 : 3;
  const cols = lonSpan > 100 ? 3 : 4;
  const points: Array<{ lat: number; lon: number }> = [];

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      points.push({
        lat: bbox.south + (latSpan * (row + 0.5)) / rows,
        lon: bbox.west + (lonSpan * (col + 0.5)) / cols
      });
    }
  }

  return points.slice(0, 12);
}
