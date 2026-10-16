import { useQuery } from "@tanstack/react-query";
import { getMapContext } from "../../services/api";
import { Coordinates } from "../../types/api";

export function useMapContext(
  coordinates: Coordinates | undefined,
  includeWeather: boolean,
  includeCountry: boolean,
  includeAirQuality: boolean
) {
  return useQuery({
    queryKey: [
      "map-context",
      coordinates?.lat.toFixed(4),
      coordinates?.lon.toFixed(4),
      includeWeather,
      includeCountry,
      includeAirQuality
    ],
    queryFn: ({ signal }) =>
      getMapContext(
        coordinates!.lat,
        coordinates!.lon,
        includeWeather,
        includeCountry,
        includeAirQuality,
        signal
      ),
    enabled: Boolean(coordinates),
    staleTime: 300_000
  });
}
