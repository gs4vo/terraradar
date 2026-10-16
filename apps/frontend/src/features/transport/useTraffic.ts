import { useQuery } from "@tanstack/react-query";
import { getTraffic } from "../../services/api";
import { BoundingBox, TrafficFlow } from "../../types/api";
import { bboxToQueryKey, isUsableBBox, snapBBoxForQuery } from "../../utils/map";

export function useTraffic(bbox: BoundingBox | undefined, enabled: boolean, zoom: number) {
  const queryBBox = snapBBoxForQuery(bbox, 3);
  const zoomReady = zoom >= 4;
  return useQuery({
    queryKey: ["traffic", bboxToQueryKey(queryBBox)],
    queryFn: async ({ signal }) => {
      const response = await getTraffic(queryBBox!, signal);
      return Array.isArray(response) ? response : ([] as TrafficFlow[]);
    },
    enabled: enabled && zoomReady && isUsableBBox(queryBBox),
    staleTime: 45_000,
    gcTime: 5 * 60_000,
    placeholderData: (previousData) => previousData,
    refetchInterval: enabled && zoomReady ? 60_000 : false
  });
}
