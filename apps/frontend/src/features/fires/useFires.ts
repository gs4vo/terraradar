import { useQuery } from "@tanstack/react-query";
import { getFires } from "../../services/api";
import { BoundingBox, FireDetection } from "../../types/api";
import { bboxToQueryKey, isUsableBBox, snapBBoxForQuery } from "../../utils/map";

export function useFires(bbox: BoundingBox | undefined, enabled: boolean) {
  const queryBBox = snapBBoxForQuery(bbox, 2);
  return useQuery({
    queryKey: ["fires", bboxToQueryKey(queryBBox)],
    queryFn: async ({ signal }) => {
      const response = await getFires(queryBBox!, signal);
      return Array.isArray(response) ? response : ([] as FireDetection[]);
    },
    enabled: enabled && isUsableBBox(queryBBox),
    staleTime: 180_000,
    gcTime: 20 * 60_000,
    placeholderData: (previousData) => previousData,
    refetchInterval: enabled ? 240_000 : false
  });
}
