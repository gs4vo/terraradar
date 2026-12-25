import { isRecord, optionalNumber, optionalString } from "../../common/utils/records";

export interface RadioStation {
  id: string;
  name: string;
  /** Estado, só no Brasil: nos outros países o catálogo erra muito. */
  state?: string;
  country: string;
  latitude: number;
  longitude: number;
  /** Endereço do som, que toca direto no navegador. */
  stream: string;
}

/** O catálogo tem cópias em mais de um servidor: se um cair, vale o próximo. */
export const HOSTS = ["de1.api.radio-browser.info", "fi1.api.radio-browser.info", "all.api.radio-browser.info"];

/** As mais ouvidas do mundo e, à parte, as do Brasil: sozinhas elas quase não entrariam na primeira lista. */
export const QUERIES: Array<Record<string, string>> = [{ limit: "12000" }, { limit: "3000", countrycode: "BR" }];

export function catalogUrl(host: string, query: Record<string, string>): string {
  const params = { has_geo_info: "true", hidebroken: "true", is_https: "true", order: "clickcount", reverse: "true", ...query };
  return `https://${host}/json/stations/search?${new URLSearchParams(params)}`;
}

const CODECS = new Set(["MP3", "AAC", "AAC+"]);
/** Tantas rádios no mesmo ponto exato é o centro do país, posto por quem não sabia o lugar. */
const SAME_POINT = 8;

const cleanName = (name: string) => name.replace(/[\s#|_*-]*$/, "").replace(/^[\s#|_*-]+/, "").replace(/\s+/g, " ").slice(0, 70);

/** Escolhe poucas rádios por região, das mais ouvidas para as menos, para o globo inteiro ter o que tocar. */
export function chooseStations(catalog: unknown[]): RadioStation[] {
  const clicks = (station: Record<string, unknown>) => optionalNumber(station.clickcount) ?? 0;
  const list = catalog.filter(isRecord).sort((a, b) => clicks(b) - clicks(a));
  const point = (station: Record<string, unknown>) => `${String(station.geo_lat)},${String(station.geo_long)}`;
  const unique = [...new Map(list.map((station) => [station.stationuuid, station])).values()];
  const crowd = new Map<string, number>();
  for (const station of unique) if (!optionalString(station.state)) crowd.set(point(station), (crowd.get(point(station)) ?? 0) + 1);

  const names = new Set<string>();
  const streams = new Set<string>();
  const cells = new Map<string, number>();
  return unique.flatMap((station): RadioStation[] => {
    const id = optionalString(station.stationuuid);
    const name = cleanName(optionalString(station.name) ?? "");
    const stream = optionalString(station.url_resolved);
    const country = optionalString(station.countrycode);
    const latitude = optionalNumber(station.geo_lat);
    const longitude = optionalNumber(station.geo_long);
    if (!id || !name || !stream?.startsWith("https://") || !country || latitude === undefined || longitude === undefined) return [];
    if (Math.abs(latitude) > 85 || Math.abs(longitude) > 180 || (latitude === 0 && longitude === 0)) return [];
    if (station.hls === 1 || !CODECS.has(String(station.codec)) || (crowd.get(point(station)) ?? 0) >= SAME_POINT) return [];

    const brazil = country === "BR";
    const size = brazil ? 1 : 2;
    const cell = `${brazil}:${Math.floor(latitude / size)}:${Math.floor(longitude / size)}`;
    const taken = cells.get(cell) ?? 0;
    const sameName = `${name.toLowerCase()}:${cell}`;
    if (taken >= (brazil ? 5 : 3) || names.has(sameName) || streams.has(stream)) return [];
    cells.set(cell, taken + 1);
    names.add(sameName);
    streams.add(stream);
    return [
      {
        id: `radio-${id.slice(0, 13)}`,
        name,
        state: brazil ? optionalString(station.state) : undefined,
        country,
        latitude: Number(latitude.toFixed(2)),
        longitude: Number(longitude.toFixed(2)),
        stream
      }
    ];
  });
}
