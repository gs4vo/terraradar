import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { HttpClientService } from "../../common/http/http-client.service";
import { BoundingBox } from "../../common/utils/bbox";
import { isRecord, optionalNumber, optionalString } from "../../common/utils/records";
import { GeocodingProvider, PlaceSearchResult, ReverseGeocodeResult } from "./search.types";

interface NominatimSearchResult {
  place_id?: number;
  osm_type?: string;
  osm_id?: number;
  lat?: string;
  lon?: string;
  display_name?: string;
  boundingbox?: string[];
  class?: string;
  type?: string;
  importance?: number;
  address?: Record<string, unknown>;
}

interface NominatimReverseResult {
  lat?: string;
  lon?: string;
  display_name?: string;
  name?: string;
  address?: Record<string, unknown>;
}

interface PhotonResponse {
  features?: PhotonFeature[];
}

interface PhotonFeature {
  properties?: {
    osm_type?: string;
    osm_id?: number;
    osm_key?: string;
    osm_value?: string;
    type?: string;
    name?: string;
    street?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
    countrycode?: string;
    postcode?: string;
    extent?: number[];
  };
  geometry?: {
    coordinates?: number[];
  };
}

@Injectable()
export class NominatimProvider implements GeocodingProvider {
  private readonly userAgent: string;

  constructor(
    private readonly http: HttpClientService,
    config: ConfigService
  ) {
    this.userAgent = config.get<string>("NOMINATIM_USER_AGENT") ?? "WorldMonitor/0.1 local-development";
  }

  async search(query: string): Promise<PlaceSearchResult[]> {
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("addressdetails", "1");
    url.searchParams.set("limit", "8");
    url.searchParams.set("q", query);

    try {
      const response = await this.http.getJson<NominatimSearchResult[]>(url.toString(), {
        timeoutMs: 7000,
        headers: this.headers()
      });

      return response.flatMap((result) => normalizeSearchResult(result));
    } catch {
      return this.searchPhoton(query);
    }
  }

  async reverse(lat: number, lon: number): Promise<ReverseGeocodeResult | null> {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("addressdetails", "1");
    url.searchParams.set("lat", lat.toFixed(6));
    url.searchParams.set("lon", lon.toFixed(6));
    url.searchParams.set("zoom", "14");

    const response = await this.http.getJson<NominatimReverseResult>(url.toString(), {
      timeoutMs: 7000,
      headers: this.headers()
    });

    return normalizeReverseResult(response, lat, lon);
  }

  private headers(): Record<string, string> {
    return {
      "User-Agent": this.userAgent,
      "Accept-Language": "en"
    };
  }

  private async searchPhoton(query: string): Promise<PlaceSearchResult[]> {
    const url = new URL("https://photon.komoot.io/api/");
    url.searchParams.set("q", query);
    url.searchParams.set("limit", "8");
    url.searchParams.set("lang", "en");

    const response = await this.http.getJson<PhotonResponse>(url.toString(), {
      timeoutMs: 7000,
      headers: this.headers()
    });

    return (response.features ?? []).flatMap((feature) => normalizePhotonResult(feature));
  }
}

function normalizeSearchResult(result: NominatimSearchResult): PlaceSearchResult[] {
  const latitude = Number(result.lat);
  const longitude = Number(result.lon);
  const label = optionalString(result.display_name);

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || !label) {
    return [];
  }

  const idParts = [result.osm_type, result.osm_id ?? result.place_id].filter(Boolean);
  const countryCode = readAddressString(result.address, "country_code")?.toUpperCase();

  return [
    {
      id: idParts.join(":") || `${latitude}:${longitude}`,
      label,
      latitude,
      longitude,
      bbox: parseBoundingBox(result.boundingbox),
      category: optionalString(result.class),
      type: optionalString(result.type),
      countryCode,
      importance: optionalNumber(result.importance),
      source: "Nominatim"
    }
  ];
}

function normalizeReverseResult(
  result: NominatimReverseResult,
  fallbackLat: number,
  fallbackLon: number
): ReverseGeocodeResult | null {
  const latitude = Number(result.lat);
  const longitude = Number(result.lon);
  const address = isRecord(result.address) ? result.address : {};

  return {
    source: "Nominatim",
    latitude: Number.isFinite(latitude) ? latitude : fallbackLat,
    longitude: Number.isFinite(longitude) ? longitude : fallbackLon,
    displayName: optionalString(result.display_name),
    name: optionalString(result.name),
    road: readAddressString(address, "road"),
    neighbourhood:
      readAddressString(address, "neighbourhood") ??
      readAddressString(address, "suburb") ??
      readAddressString(address, "quarter"),
    city:
      readAddressString(address, "city") ??
      readAddressString(address, "town") ??
      readAddressString(address, "village") ??
      readAddressString(address, "municipality"),
    state: readAddressString(address, "state"),
    country: readAddressString(address, "country"),
    countryCode: readAddressString(address, "country_code")?.toUpperCase()
  };
}

function normalizePhotonResult(feature: PhotonFeature): PlaceSearchResult[] {
  const coordinates = feature.geometry?.coordinates;
  const longitude = coordinates?.[0];
  const latitude = coordinates?.[1];
  const properties = feature.properties ?? {};
  const name = optionalString(properties.name);

  if (typeof latitude !== "number" || typeof longitude !== "number" || !name) {
    return [];
  }

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return [];
  }

  const placeParts = [
    name,
    optionalString(properties.city),
    optionalString(properties.county),
    optionalString(properties.state),
    optionalString(properties.country)
  ];
  const label = Array.from(new Set(placeParts.filter((part): part is string => Boolean(part)))).join(", ");
  const osmId = properties.osm_id;
  const idParts = [properties.osm_type, osmId].filter(Boolean);

  return [
    {
      id: idParts.join(":") || `${latitude}:${longitude}`,
      label,
      latitude,
      longitude,
      bbox: parsePhotonBoundingBox(properties.extent),
      category: optionalString(properties.osm_key),
      type: optionalString(properties.osm_value) ?? optionalString(properties.type),
      countryCode: optionalString(properties.countrycode)?.toUpperCase(),
      source: "Nominatim"
    }
  ];
}

function parseBoundingBox(value?: string[]): BoundingBox | undefined {
  if (!value || value.length !== 4) {
    return undefined;
  }

  const [southRaw, northRaw, westRaw, eastRaw] = value;
  const south = Number(southRaw);
  const north = Number(northRaw);
  const west = Number(westRaw);
  const east = Number(eastRaw);

  if (![south, north, west, east].every(Number.isFinite)) {
    return undefined;
  }

  return { south, north, west, east };
}

function parsePhotonBoundingBox(value?: number[]): BoundingBox | undefined {
  if (!value || value.length !== 4) {
    return undefined;
  }

  const [west, north, east, south] = value;
  if (
    typeof south !== "number" ||
    typeof north !== "number" ||
    typeof west !== "number" ||
    typeof east !== "number"
  ) {
    return undefined;
  }

  if (![south, north, west, east].every(Number.isFinite)) {
    return undefined;
  }

  return { south, north, west, east };
}

function readAddressString(address: Record<string, unknown> | undefined, key: string): string | undefined {
  if (!address) {
    return undefined;
  }

  return optionalString(address[key]);
}
