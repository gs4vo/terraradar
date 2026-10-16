import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { BoundingBox } from "../../common/utils/bbox";
import { FireDetection, FireProvider } from "./fire.types";

@Injectable()
export class NasaFirmsProvider implements FireProvider {
  private readonly apiKey?: string;

  constructor(config: ConfigService) {
    this.apiKey = config.get<string>("NASA_FIRMS_API_KEY");
  }

  async getFires(bounds: BoundingBox): Promise<FireDetection[]> {
    if (!this.apiKey) {
      throw new ServiceUnavailableException("A chave da API NASA FIRMS não está configurada");
    }

    const bbox = [bounds.west, bounds.south, bounds.east, bounds.north].map((value) => value.toFixed(4)).join(",");
    const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${this.apiKey}/VIIRS_SNPP_NRT/${bbox}/1`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);

    try {
      const response = await fetch(url, {
        signal: controller.signal
      });
      if (!response.ok) {
        throw new ServiceUnavailableException(`A NASA FIRMS retornou o código ${response.status}`);
      }
      const csv = await response.text();
      return parseFirmsCsv(csv);
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error;
      }
      const message = error instanceof Error ? error.message : "Erro desconhecido na fonte de dados";
      throw new ServiceUnavailableException(`NASA FIRMS indisponível: ${message}`);
    } finally {
      clearTimeout(timeout);
    }
  }
}

function parseFirmsCsv(csv: string): FireDetection[] {
  const [headerLine, ...rows] = csv.trim().split(/\r?\n/);
  if (!headerLine || rows.length === 0) {
    return [];
  }

  const headers = headerLine.split(",");
  return rows.flatMap((row, index) => {
    const record = Object.fromEntries(headers.map((header, cellIndex) => [header, row.split(",")[cellIndex]]));
    const latitude = Number(record.latitude);
    const longitude = Number(record.longitude);

    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return [];
    }

    const acquiredAt = [record.acq_date, record.acq_time].filter(Boolean).join(" ");
    const brightness = Number(record.bright_ti4 ?? record.brightness);

    return [
      {
        id: `${record.latitude}:${record.longitude}:${record.acq_date}:${record.acq_time}:${index}`,
        latitude,
        longitude,
        satellite: record.satellite,
        detectionTime: acquiredAt || undefined,
        confidence: record.confidence,
        brightnessKelvin: Number.isFinite(brightness) ? brightness : undefined,
        source: "NASA FIRMS" as const
      }
    ];
  });
}
