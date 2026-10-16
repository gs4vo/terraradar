import { useQuery } from "@tanstack/react-query";
import { searchPlaces } from "../../services/api";

export function usePlaceSearch(query: string) {
  const normalizedQuery = query.trim();
  return useQuery({
    queryKey: ["search", normalizedQuery.toLowerCase()],
    queryFn: ({ signal }) => searchPlaces(normalizedQuery, signal),
    enabled: normalizedQuery.length >= 2,
    staleTime: 86_400_000
  });
}
