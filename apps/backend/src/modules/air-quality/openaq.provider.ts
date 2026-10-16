import { Injectable, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { HttpClientService } from "../../common/http/http-client.service";
import { optionalNumber, optionalString } from "../../common/utils/records";
import { AirQualityParameterValue, AirQualityProvider, AirQualityReading } from "./air-quality.types";

interface OpenAQLocationsResponse {
  results?: OpenAQLocation[];
}

interface OpenAQLocation {
  id?: number;
  name?: string;
  locality?: string;
  country?: {
    code?: string;
  };
  coordinates?: {
    latitude?: number;
    longitude?: number;
  };
  sensors?: OpenAQSensor[];
}

interface OpenAQSensor {
  id?: number;
  name?: string;
  parameter?: {
    name?: string;
    units?: string;
    displayName?: string;
  };
}

interface OpenAQLatestResponse {
  results?: OpenAQLatestMeasurement[];
}

interface OpenAQLatestMeasurement {
  value?: number;
  sensorsId?: number;
  parameter?: {
    name?: string;
    units?: string;
  };
  datetime?: {
    utc?: string;
    local?: string;
  };
}

@Injectable()
export class OpenAqProvider implements AirQualityProvider {
  private readonly apiKey?: string;
  private readonly maxMeasurementAgeMs = 7 * 24 * 60 * 60 * 1000;

  constructor(
    config: ConfigService,
    private readonly http: HttpClientService
  ) {
    this.apiKey = config.get<string>("OPENAQ_API_KEY") ?? config.get<string>("OPENAQ");
  }

  async getAirQuality(lat: number, lon: number): Promise<AirQualityReading> {
    if (!this.apiKey) {
      throw new ServiceUnavailableException("A chave da API OpenAQ não está configurada");
    }

    const candidates = await this.findNearestLocations(lat, lon);
    const measuredCandidates = await Promise.all(
      candidates.map(async (location) => {
        const latest = await this.getLatestMeasurements(location.id);
        const sensors = new Map(
          (location.sensors ?? [])
            .filter((sensor): sensor is OpenAQSensor & { id: number } => typeof sensor.id === "number")
            .map((sensor) => [sensor.id, sensor])
        );
        const parameterValues = latest
          .map((measurement) => normalizeMeasurement(measurement, sensors.get(measurement.sensorsId ?? -1)))
          .filter((measurement): measurement is AirQualityParameterValue => measurement !== null)
          .filter((measurement) => this.isRecent(measurement.observedAt));

        return {
          location,
          parameterValues
        };
      })
    );

    const candidate = measuredCandidates
      .filter((item) => item.parameterValues.length > 0)
      .sort((a, b) => observedTimeMs(b.parameterValues) - observedTimeMs(a.parameterValues))[0];

    if (!candidate) {
      throw new NotFoundException("Nenhuma medição recente da OpenAQ foi encontrada perto deste local");
    }

    const { location, parameterValues } = candidate;

    const pm25 = findValue(parameterValues, "pm25");
    const latitude = optionalNumber(location.coordinates?.latitude) ?? lat;
    const longitude = optionalNumber(location.coordinates?.longitude) ?? lon;

    return {
      source: "OpenAQ",
      fetchedAt: new Date().toISOString(),
      latitude,
      longitude,
      locationId: location.id,
      locationName: optionalString(location.name),
      locality: optionalString(location.locality),
      countryCode: optionalString(location.country?.code),
      pm25,
      pm10: findValue(parameterValues, "pm10"),
      carbonMonoxide: findValue(parameterValues, "co"),
      nitrogenDioxide: findValue(parameterValues, "no2"),
      sulfurDioxide: findValue(parameterValues, "so2"),
      ozone: findValue(parameterValues, "o3"),
      aqi: pm25,
      category: getPm25Category(pm25),
      observedAt: latestObservedAt(parameterValues),
      parameterValues
    };
  }

  private async findNearestLocations(
    lat: number,
    lon: number
  ): Promise<Array<Required<Pick<OpenAQLocation, "id">> & OpenAQLocation>> {
    const url = new URL("https://api.openaq.org/v3/locations");
    url.searchParams.set("coordinates", `${lat.toFixed(4)},${lon.toFixed(4)}`);
    url.searchParams.set("radius", "25000");
    url.searchParams.set("limit", "10");
    url.searchParams.set("page", "1");

    const response = await this.http.getJson<OpenAQLocationsResponse>(url.toString(), {
      timeoutMs: 8000,
      headers: this.headers()
    });

    const locations =
      response.results
        ?.filter((item): item is OpenAQLocation & { id: number } => typeof item.id === "number")
        .map((item) => ({ ...item, id: item.id })) ?? [];

    if (locations.length === 0) {
      throw new NotFoundException("Nenhuma estação de monitoramento da OpenAQ foi encontrada em um raio de 25 km");
    }

    return locations;
  }

  private async getLatestMeasurements(locationId: number): Promise<OpenAQLatestMeasurement[]> {
    const url = new URL(`https://api.openaq.org/v3/locations/${locationId}/latest`);
    url.searchParams.set("limit", "100");
    url.searchParams.set("page", "1");

    const response = await this.http.getJson<OpenAQLatestResponse>(url.toString(), {
      timeoutMs: 8000,
      headers: this.headers()
    });

    return response.results ?? [];
  }

  private headers(): Record<string, string> {
    return {
      "X-API-Key": this.apiKey ?? ""
    };
  }

  private isRecent(observedAt?: string): boolean {
    if (!observedAt) {
      return false;
    }

    const observedMs = Date.parse(observedAt);
    return Number.isFinite(observedMs) && Date.now() - observedMs <= this.maxMeasurementAgeMs;
  }
}

function normalizeMeasurement(
  measurement: OpenAQLatestMeasurement,
  sensor?: OpenAQSensor
): AirQualityParameterValue | null {
  const rawName =
    optionalString(measurement.parameter?.name) ??
    optionalString(sensor?.parameter?.name) ??
    optionalString(sensor?.name);
  const value = optionalNumber(measurement.value);
  if (!rawName || typeof value !== "number") {
    return null;
  }

  const parameter = normalizeParameterName(rawName);
  if (!["pm25", "pm10", "co", "no2", "so2", "o3"].includes(parameter)) {
    return null;
  }

  return {
    parameter,
    label: optionalString(sensor?.parameter?.displayName) ?? parameterLabel(parameter),
    value,
    unit: optionalString(measurement.parameter?.units) ?? optionalString(sensor?.parameter?.units),
    observedAt: optionalString(measurement.datetime?.utc) ?? optionalString(measurement.datetime?.local)
  };
}

function normalizeParameterName(value: string): string {
  return value.toLowerCase().replace(".", "").replace("_", "");
}

function parameterLabel(parameter: string): string {
  const labels: Record<string, string> = {
    pm25: "PM2.5",
    pm10: "PM10",
    co: "CO",
    no2: "NO2",
    so2: "SO2",
    o3: "O3"
  };

  return labels[parameter] ?? parameter.toUpperCase();
}

function findValue(values: AirQualityParameterValue[], parameter: string): number | undefined {
  return values.find((value) => value.parameter === parameter)?.value;
}

function latestObservedAt(values: AirQualityParameterValue[]): string | undefined {
  const timestamps = values
    .map((value) => value.observedAt)
    .filter((value): value is string => typeof value === "string")
    .sort();

  return timestamps.at(-1);
}

function observedTimeMs(values: AirQualityParameterValue[]): number {
  const observedAt = latestObservedAt(values);
  return observedAt ? Date.parse(observedAt) : 0;
}

function getPm25Category(pm25?: number): string | undefined {
  if (typeof pm25 !== "number") {
    return undefined;
  }

  if (pm25 <= 12) {
    return "Good";
  }
  if (pm25 <= 35.4) {
    return "Moderate";
  }
  if (pm25 <= 55.4) {
    return "Unhealthy for sensitive groups";
  }
  if (pm25 <= 150.4) {
    return "Unhealthy";
  }
  if (pm25 <= 250.4) {
    return "Very unhealthy";
  }
  return "Hazardous";
}
