import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { HttpClientService } from "../../common/http/http-client.service";
import { optionalNumber, optionalString } from "../../common/utils/records";
import { City } from "./cities.types";

export interface GeocodingResult {
  id?: number;
  name?: string;
  latitude?: number;
  longitude?: number;
  feature_code?: string;
  country?: string;
  country_code?: string;
  admin1?: string;
  population?: number;
}

interface NominatimReverse {
  name?: string;
  address?: Record<string, unknown>;
}

const REVERSE_EVERY_MS = 1000;
const REVERSE_MAX_WAIT_MS = 5000;

@Injectable()
export class GeocodingProvider {
  private readonly userAgent: string;
  /** Quando a próxima consulta ao Nominatim pode sair. */
  private nextReverse = 0;

  constructor(
    private readonly http: HttpClientService,
    config: ConfigService
  ) {
    this.userAgent = config.get<string>("NOMINATIM_USER_AGENT") || "TerraRadar/1.0";
  }

  async search(query: string): Promise<City[]> {
    const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
    url.searchParams.set("name", query);
    url.searchParams.set("count", "100");
    url.searchParams.set("language", "pt");

    const response = await this.http.getJson<{ results?: GeocodingResult[] }>(url.toString(), { timeoutMs: 6000 });
    return toCities(response.results ?? []);
  }

  async reverse(latitude: number, longitude: number): Promise<Omit<City, "id"> | null> {
    // O Nominatim é gratuito e pede no máximo uma consulta por segundo.
    const wait = Math.max(0, this.nextReverse - Date.now());
    if (wait > REVERSE_MAX_WAIT_MS) throw new ServiceUnavailableException("Muitos lugares procurados ao mesmo tempo");
    this.nextReverse = Date.now() + wait + REVERSE_EVERY_MS;
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));

    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("zoom", "10");
    url.searchParams.set("lat", String(latitude));
    url.searchParams.set("lon", String(longitude));

    const response = await this.http.getJson<NominatimReverse>(url.toString(), {
      timeoutMs: 6000,
      headers: { "User-Agent": this.userAgent, "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.5" }
    });
    const address = response.address ?? {};
    const name =
      ["city", "town", "municipality", "village", "county"]
        .map((key) => optionalString(address[key]))
        .find(Boolean) ?? optionalString(response.name);

    if (!name) {
      return null;
    }
    return {
      name,
      region: optionalString(address.state),
      country: optionalString(address.country),
      countryCode: optionalString(address.country_code)?.toUpperCase(),
      latitude,
      longitude
    };
  }
}

/** Só lugares habitados, com o Brasil e as cidades maiores primeiro entre nomes iguais. */
export function toCities(results: GeocodingResult[]): City[] {
  const cities = results.flatMap((result): City[] => {
    const name = optionalString(result.name);
    if (!name || !result.feature_code?.startsWith("PPL")) {
      return [];
    }
    if (typeof result.latitude !== "number" || typeof result.longitude !== "number") {
      return [];
    }
    return [
      {
        id: String(result.id ?? `${result.latitude},${result.longitude}`),
        name,
        region: optionalString(result.admin1),
        country: optionalString(result.country),
        countryCode: optionalString(result.country_code),
        latitude: result.latitude,
        longitude: result.longitude,
        population: optionalNumber(result.population)
      }
    ];
  });

  const weight = (city: City) =>
    Math.log10((city.population ?? 0) + 10) + (city.countryCode === "BR" ? 2 : 0);
  return cities.sort((a, b) => weight(b) - weight(a));
}
