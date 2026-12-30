import { Injectable } from "@nestjs/common";
import { CacheService } from "../../common/cache/cache.service";
import { HttpClientService } from "../../common/http/http-client.service";
import { StationPoint } from "../world/world.types";
import { ANTENNAS_URL, AntennaSite, toAntennas } from "./antennas";
import { Crew, CREW_URL, toCrews } from "./crew";
import { EARTH_URL, EarthPhoto, toEarthPhotos } from "./earth";
import { Launch, LAUNCHES_URL, toLaunches } from "./launches";
import { CraftId, CRAFTS, Elements, orbitTrack, orbitUrl, toElements } from "./orbits";

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const POLITE = { headers: { "User-Agent": "TerraRadar/1.0" }, timeoutMs: 20_000 };

/** Foguetes, estações, astronautas e tudo o mais que está fora da Terra. Só busca quando alguém pede. */
@Injectable()
export class SpaceService {
  /** Um lançamento perto da hora muda o tempo todo; a fonte grátis aceita 15 pedidos por hora. */
  private near = false;

  constructor(
    private readonly http: HttpClientService,
    private readonly cache: CacheService
  ) {}

  async getLaunches(): Promise<Launch[]> {
    const launches = await this.cache.staleWhileRevalidate("launches:v1", (this.near ? 5 : 20) * MINUTE, DAY, async () => toLaunches(await this.http.getJson<unknown>(LAUNCHES_URL, POLITE)));
    this.near = launches.some(({ time, precision }) => precision === "time" && Math.abs(Date.parse(time) - Date.now()) < 75 * MINUTE * 1000);
    return launches;
  }

  getCrews(): Promise<Crew[]> {
    return this.cache.staleWhileRevalidate("crews:v1", 12 * HOUR, 10 * DAY, async () => toCrews(await this.http.getJson<unknown>(CREW_URL, POLITE)));
  }

  async getOrbits(now = Date.now()): Promise<Partial<Record<CraftId, StationPoint[]>>> {
    const tracks = await Promise.all(
      (Object.keys(CRAFTS) as CraftId[]).map(async (id) => {
        const elements = await this.cache
          .staleWhileRevalidate<Elements>(`orbit:v1:${id}`, 8 * HOUR, 4 * DAY, async () => toElements(await this.http.getJson<unknown>(orbitUrl(CRAFTS[id]), POLITE)))
          // Sem um dos dois, o outro continua no globo.
          .catch(() => undefined);
        return elements ? [[id, orbitTrack(elements, now)] as const] : [];
      })
    );
    return Object.fromEntries(tracks.flat());
  }

  getEarth(): Promise<EarthPhoto[]> {
    return this.cache.staleWhileRevalidate("earth:v1", HOUR, 10 * DAY, async () => toEarthPhotos(await this.http.getJson<unknown>(EARTH_URL, POLITE)));
  }

  getAntennas(): Promise<AntennaSite[]> {
    return this.cache.staleWhileRevalidate("antennas:v1", 20, 5 * MINUTE, async () => toAntennas(await this.http.getText(ANTENNAS_URL, POLITE)));
  }
}
