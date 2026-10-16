import { useQuery } from "@tanstack/react-query";
import { getEvents, getFloods, getNowEvents, getVolcanoes } from "../../services/api";
import { BoundingBox } from "../../types/api";
import { bboxToQueryKey, isUsableBBox, snapBBoxForQuery } from "../../utils/map";

export function useGlobalEvents(bbox: BoundingBox | undefined, enabled: boolean) {
  const queryBBox = snapBBoxForQuery(bbox, 3);
  return useQuery({
    queryKey: ["global-events", bboxToQueryKey(queryBBox)],
    queryFn: ({ signal }) => getEvents(queryBBox!, signal),
    enabled: enabled && isUsableBBox(queryBBox),
    staleTime: 120_000,
    gcTime: 15 * 60_000,
    placeholderData: (previousData) => previousData,
    refetchInterval: enabled ? 300_000 : false
  });
}

export function useNowEvents() {
  return useQuery({
    queryKey: ["now-events"],
    queryFn: ({ signal }) => getNowEvents(signal),
    staleTime: 90_000,
    refetchInterval: 120_000
  });
}

export function useNaturalEvents(
  category: "volcanoes" | "floods",
  bbox: BoundingBox | undefined,
  enabled: boolean
) {
  const queryBBox = snapBBoxForQuery(bbox, 3);
  return useQuery({
    queryKey: [category, bboxToQueryKey(queryBBox)],
    queryFn: ({ signal }) => (category === "volcanoes" ? getVolcanoes(queryBBox!, signal) : getFloods(queryBBox!, signal)),
    enabled: enabled && isUsableBBox(queryBBox),
    staleTime: 300_000,
    gcTime: 20 * 60_000,
    placeholderData: (previousData) => previousData,
    refetchInterval: enabled ? 300_000 : false
  });
}
