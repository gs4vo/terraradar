import { useQuery } from "@tanstack/react-query";
import { getFlights } from "../../services/api";
import { BoundingBox } from "../../types/api";
import { bboxToQueryKey, isUsableBBox, snapBBoxForQuery } from "../../utils/map";

export function useFlights(bbox: BoundingBox | undefined, enabled: boolean) {
  const queryBBox = snapBBoxForQuery(bbox, 1);
  return useQuery({
    queryKey: ["flights", bboxToQueryKey(queryBBox)],
    queryFn: ({ signal }) => getFlights(queryBBox!, signal),
    enabled: enabled && isUsableBBox(queryBBox),
    staleTime: 20_000,
    gcTime: 5 * 60_000,
    placeholderData: (previousData) => previousData,
    refetchInterval: enabled ? 30_000 : false
  });
}
