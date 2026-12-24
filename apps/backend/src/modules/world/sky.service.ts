import { Injectable, Logger } from "@nestjs/common";
import { HttpClientService } from "../../common/http/http-client.service";
import { visiblePasses } from "./passes";
import { satelliteTimesUrl, toFrames } from "./satellite";
import { parseOrbit, stationTrack, StateVector } from "./station";
import { Aurora, SatelliteFrame, SkySnapshot, StationPass } from "./world.types";

const AURORA_URL = "https://services.swpc.noaa.gov/json/ovation_aurora_latest.json";
const SCALES_URL = "https://services.swpc.noaa.gov/products/noaa-scales.json";
const ORBIT_URL = "https://nasa-public-data.s3.amazonaws.com/iss-coords/current/ISS_OEM/ISS.OEM_J2K_EPH.txt";

const MINUTE = 60_000;
const SATELLITE_MAX_AGE_MS = 6 * 60 * MINUTE;
const AURORA_MAX_AGE_MS = 3 * 60 * MINUTE;

/** Guarda a última resposta boa e só busca de novo depois de um tempo, quando alguém pede. */
class Fresh<T> {
  private value: T | null = null;
  private nextTry = 0;
  private loading?: Promise<void>;

  constructor(
    private readonly load: () => Promise<T>,
    private readonly everyMs: number,
    private readonly onError: (error: unknown) => void
  ) {}

  async get(): Promise<T | null> {
    if (Date.now() >= this.nextTry) {
      this.loading ??= this.load()
        .then(
          (value) => {
            this.value = value;
            this.nextTry = Date.now() + this.everyMs;
          },
          (error: unknown) => {
            this.nextTry = Date.now() + 2 * MINUTE;
            this.onError(error);
          }
        )
        .finally(() => (this.loading = undefined));
      // Com algo na mão, ninguém espera a fonte.
      if (this.value === null) await this.loading;
    }
    return this.value;
  }
}

/** O que está acima do mapa: aurora e Estação Espacial. */
@Injectable()
export class SkyService {
  private readonly logger = new Logger(SkyService.name);
  private readonly aurora: Fresh<Aurora>;
  private readonly orbit: Fresh<StateVector[]>;
  private readonly satellite: Fresh<SatelliteFrame[]>;

  constructor(http: HttpClientService) {
    const warn = (error: unknown) => this.logger.warn(error instanceof Error ? error.message : String(error));
    this.aurora = new Fresh(
      async () => {
        const [grid, scales] = await Promise.all([
          http.getJson<OvationGrid>(AURORA_URL, { timeoutMs: 15_000 }),
          http.getJson<Record<string, { G?: { Scale?: string | null } }>>(SCALES_URL).catch(() => null)
        ]);
        return toAurora(grid, Number(scales?.["0"]?.G?.Scale ?? 0));
      },
      10 * MINUTE,
      warn
    );
    // A rota publicada cobre 15 dias, mas é refeita quando a estação faz uma manobra.
    this.orbit = new Fresh(
      async () => parseOrbit(await http.getText(ORBIT_URL, { timeoutMs: 20_000 })),
      6 * 60 * MINUTE,
      warn
    );
    this.satellite = new Fresh(
      async () => toFrames(await http.getText(satelliteTimesUrl(Date.now()), { timeoutMs: 15_000 })),
      10 * MINUTE,
      warn
    );
  }

  async getSatellite(now = Date.now()): Promise<SatelliteFrame[]> {
    const frames = (await this.satellite.get()) ?? [];
    return now - (frames.at(-1)?.time ?? 0) < SATELLITE_MAX_AGE_MS ? frames : [];
  }

  async getPasses(latitude: number, longitude: number): Promise<StationPass[]> {
    return visiblePasses((await this.orbit.get()) ?? [], latitude, longitude, Date.now());
  }

  async getSnapshot(now = Date.now()): Promise<SkySnapshot> {
    const [aurora, orbit] = await Promise.all([this.aurora.get(), this.orbit.get()]);
    return {
      aurora: aurora && now - Date.parse(aurora.time) < AURORA_MAX_AGE_MS ? aurora : null,
      station: stationTrack(orbit ?? [], now)
    };
  }
}

export interface OvationGrid {
  "Forecast Time"?: string;
  /** Longitude (0 a 359), latitude e chance. */
  coordinates?: Array<[number, number, number]>;
}

const COLUMNS = 120;
const FIRST_LATITUDE = 40;
const ROWS = 90 - FIRST_LATITUDE;

export function toAurora(grid: OvationGrid, solarStorm: number): Aurora {
  const time = grid["Forecast Time"];
  if (!time || !Array.isArray(grid.coordinates)) {
    throw new Error("A NOAA respondeu a aurora em um formato desconhecido");
  }
  const north = new Array<number>(COLUMNS * ROWS).fill(0);
  const south = new Array<number>(COLUMNS * ROWS).fill(0);
  const degrees = 360 / COLUMNS;
  for (const [longitude, latitude, chance] of grid.coordinates) {
    const row = Math.abs(latitude) - FIRST_LATITUDE;
    if (row < 0 || row >= ROWS) continue;
    const index = row * COLUMNS + Math.floor(((longitude + 180) % 360) / degrees);
    const side = latitude > 0 ? north : south;
    side[index] = Math.max(side[index]!, chance);
  }
  return { time, solarStorm: Number.isFinite(solarStorm) ? solarStorm : 0, columns: COLUMNS, north, south };
}
