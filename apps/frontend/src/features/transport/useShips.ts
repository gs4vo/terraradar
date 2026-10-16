import { useQuery } from "@tanstack/react-query";
import { getMaritime } from "../../services/api";
import { BoundingBox, Vessel } from "../../types/api";
import { bboxToQueryKey, isUsableBBox, snapBBoxForQuery } from "../../utils/map";

export function useShips(bbox: BoundingBox | undefined, enabled: boolean, zoom: number) {
  const queryBBox = snapBBoxForQuery(bbox, 2);
  const zoomReady = zoom >= 3;
  return useQuery({
    queryKey: ["ships", bboxToQueryKey(queryBBox)],
    queryFn: async ({ signal }) => {
      const response = await getMaritime(queryBBox!, signal);
      return Array.isArray(response) ? response : ([] as Vessel[]);
    },
    enabled: enabled && zoomReady && isUsableBBox(queryBBox),
    staleTime: 30_000,
    gcTime: 5 * 60_000,
    placeholderData: (previousData) => previousData,
    refetchInterval: enabled && zoomReady ? 45_000 : false
  });
}
