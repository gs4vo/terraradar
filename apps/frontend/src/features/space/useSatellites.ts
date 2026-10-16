import { useQuery } from "@tanstack/react-query";
import { getSatellites } from "../../services/api";

export function useSatellites(enabled: boolean) {
  return useQuery({
    queryKey: ["satellites", "iss"],
    queryFn: ({ signal }) => getSatellites("iss", signal),
    enabled,
    staleTime: 15_000,
    refetchInterval: enabled ? 20_000 : false
  });
}
