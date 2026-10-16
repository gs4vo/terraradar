import { useQuery } from "@tanstack/react-query";
import { getEarthquakes } from "../../services/api";
import { BoundingBox } from "../../types/api";
import { bboxToQueryKey, isUsableBBox, snapBBoxForQuery } from "../../utils/map";
import { EarthquakeMagnitudeFilter, EarthquakePeriod } from "../../stores/layerStore";

export function useEarthquakes(
  bbox: BoundingBox | undefined,
  magnitude: EarthquakeMagnitudeFilter,
  period: EarthquakePeriod,
  enabled: boolean
) {
  const queryBBox = snapBBoxForQuery(bbox, 2);
  return useQuery({
    queryKey: ["earthquakes", bboxToQueryKey(queryBBox), magnitude, period],
    queryFn: ({ signal }) => getEarthquakes(queryBBox!, magnitude, period, signal),
    enabled: enabled && isUsableBBox(queryBBox),
    staleTime: 60_000,
    gcTime: 15 * 60_000,
    placeholderData: (previousData) => previousData,
    refetchInterval: enabled ? 120_000 : false
  });
}
