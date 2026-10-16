import { Injectable } from "@nestjs/common";
import { HttpClientService } from "../../common/http/http-client.service";
import { BoundingBox } from "../../common/utils/bbox";
import { optionalNumber, optionalString } from "../../common/utils/records";
import { Aircraft, FlightProvider } from "./flight.types";

interface OpenSkyResponse {
  time?: number;
  states?: unknown[][];
}

@Injectable()
export class OpenSkyProvider implements FlightProvider {
  constructor(private readonly http: HttpClientService) {}

  async getAircraft(bounds: BoundingBox): Promise<Aircraft[]> {
    const url = new URL("https://opensky-network.org/api/states/all");
    url.searchParams.set("lamin", bounds.south.toFixed(4));
    url.searchParams.set("lomin", bounds.west.toFixed(4));
    url.searchParams.set("lamax", bounds.north.toFixed(4));
    url.searchParams.set("lomax", bounds.east.toFixed(4));

    const response = await this.http.getJson<OpenSkyResponse>(url.toString(), {
      timeoutMs: 8000
    });
    const updatedAt = response.time ? new Date(response.time * 1000).toISOString() : new Date().toISOString();

    return (response.states ?? []).flatMap((state) => normalizeAircraft(state, updatedAt));
  }
}

function normalizeAircraft(state: unknown[], updatedAt: string): Aircraft[] {
  const icao24 = optionalString(state[0]);
  const callsign = optionalString(state[1]);
  const country = optionalString(state[2]);
  const longitude = optionalNumber(state[5]);
  const latitude = optionalNumber(state[6]);

  if (!icao24 || typeof latitude !== "number" || typeof longitude !== "number") {
    return [];
  }

  return [
    {
      id: icao24,
      icao24,
      callsign: callsign?.trim(),
      country,
      longitude,
      latitude,
      altitudeMeters: optionalNumber(state[7]) ?? optionalNumber(state[13]),
      groundSpeedMetersPerSecond: optionalNumber(state[9]),
      headingDegrees: optionalNumber(state[10]),
      verticalRateMetersPerSecond: optionalNumber(state[11]),
      updatedAt,
      source: "OpenSky Network"
    }
  ];
}
