import { Injectable } from "@nestjs/common";
import { HttpClientService } from "../../common/http/http-client.service";
import { optionalNumber } from "../../common/utils/records";
import { SatellitePosition, SatelliteProvider } from "./satellite.types";

interface IssResponse {
  latitude?: number;
  longitude?: number;
  altitude?: number;
  velocity?: number;
  timestamp?: number;
}

@Injectable()
export class IssProvider implements SatelliteProvider {
  constructor(private readonly http: HttpClientService) {}

  async getPositions(_category: string): Promise<SatellitePosition[]> {
    const response = await this.http.getJson<IssResponse>("https://api.wheretheiss.at/v1/satellites/25544", {
      timeoutMs: 7000
    });
    const latitude = optionalNumber(response.latitude);
    const longitude = optionalNumber(response.longitude);

    if (typeof latitude !== "number" || typeof longitude !== "number") {
      return [];
    }

    return [
      {
        id: "iss-25544",
        name: "International Space Station",
        noradId: "25544",
        latitude,
        longitude,
        altitudeKm: optionalNumber(response.altitude),
        velocityKmh: optionalNumber(response.velocity),
        updatedAt: response.timestamp
          ? new Date(response.timestamp * 1000).toISOString()
          : new Date().toISOString(),
        source: "CelesTrak"
      }
    ];
  }
}
