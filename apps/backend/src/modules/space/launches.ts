export const LAUNCHES_URL = "https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=15&mode=detailed";

/** `time`: hora certa. `hour`: mais ou menos. `day` e `month`: só isso se sabe. `later`: nem isso. */
export type Precision = "time" | "hour" | "day" | "month" | "later";
export type LaunchStatus = "go" | "expected" | "undefined" | "hold" | "flying" | "success" | "failure";

export interface Launch {
  id: string;
  rocket: string;
  mission: string;
  /** O que ele leva, em português. */
  about: string;
  company: string;
  place: string;
  latitude: number;
  longitude: number;
  time: string;
  precision: Precision;
  status: LaunchStatus;
  /** Transmissão oficial no YouTube. */
  video?: string;
}

interface RawLaunch {
  id?: string;
  name?: string;
  net?: string;
  net_precision?: { abbrev?: string } | null;
  status?: { id?: number };
  launch_service_provider?: { name?: string };
  rocket?: { configuration?: { name?: string } };
  mission?: { name?: string; type?: string } | null;
  pad?: { latitude?: number | string | null; longitude?: number | string | null; location?: { name?: string } };
  vid_urls?: Array<{ url?: string; priority?: number; type?: { name?: string } | null }>;
}

const PLACES: Array<[RegExp, string]> = [
  [/Vandenberg/, "Vandenberg, Califórnia"],
  [/Cape Canaveral/, "Cabo Canaveral, Flórida"],
  [/Kennedy/, "Centro Espacial Kennedy, Flórida"],
  [/Starbase/, "Starbase, Texas"],
  [/Wallops/, "Wallops, Virgínia"],
  [/Kodiak|Pacific Spaceport/, "Kodiak, Alasca"],
  [/Tanegashima/, "Tanegashima, Japão"],
  [/Kii/, "Kushimoto, Japão"],
  [/Uchinoura/, "Uchinoura, Japão"],
  [/Wenchang|Hainan/, "Hainan, China"],
  [/Jiuquan/, "Jiuquan, China"],
  [/Xichang/, "Xichang, China"],
  [/Taiyuan/, "Taiyuan, China"],
  [/Haiyang|Yellow Sea|China/, "Costa da China"],
  [/Baikonur/, "Baikonur, Cazaquistão"],
  [/Plesetsk/, "Plesetsk, Rússia"],
  [/Vostochny/, "Vostochny, Rússia"],
  [/Guiana/, "Kourou, Guiana Francesa"],
  [/Satish/, "Sriharikota, Índia"],
  [/Mahia|New Zealand/, "Península de Mahia, Nova Zelândia"],
  [/Alc[âa]ntara/, "Alcântara, Maranhão"],
  [/And[øo]ya/, "Andøya, Noruega"],
  [/SaxaVord|Shetland/, "Ilhas Shetland, Escócia"],
  [/Esrange/, "Kiruna, Suécia"],
  [/Naro/, "Goheung, Coreia do Sul"],
  [/Bowen|Australia/, "Bowen, Austrália"]
];

const BY_NAME: Array<[RegExp, string]> = [
  [/Starlink/i, "Satélites de internet da Starlink"],
  [/Amazon Leo|Kuiper/i, "Satélites de internet da Amazon"],
  [/OneWeb/i, "Satélites de internet da OneWeb"],
  [/SatNet|Guowang|Qianfan/i, "Satélites de internet da China"],
  [/^(Crew|Soyuz MS|Shenzhou|Artemis)/i, "Nave com astronautas"]
];

const BY_TYPE: Record<string, string> = {
  Communications: "Satélite de comunicação",
  "Earth Science": "Satélite que observa a Terra",
  "Government/Top Secret": "Missão secreta de governo",
  Astrophysics: "Telescópio para estudar o universo",
  "Human Exploration": "Voo de nave de astronautas",
  Resupply: "Carga para uma estação espacial",
  "Test Flight": "Voo de teste",
  Navigation: "Satélite de localização, como o GPS",
  "Planetary Science": "Missão a outro mundo",
  "Lunar Exploration": "Missão à Lua",
  "Robotic Exploration": "Robô explorador",
  Heliophysics: "Missão para estudar o Sol",
  Technology: "Teste de tecnologia nova",
  "Dedicated Rideshare": "Vários satélites pequenos de uma vez",
  "Space Situational Awareness": "Satélite que vigia o espaço",
  Tourism: "Passeio de turistas ao espaço",
  Suborbital: "Voo que sobe e volta sem dar a volta na Terra"
};

const PRECISIONS: Record<string, Precision> = { SEC: "time", MIN: "time", HR: "hour", DAY: "day", M: "month" };
const STATUS: Record<number, LaunchStatus> = { 1: "go", 2: "undefined", 3: "success", 4: "failure", 5: "hold", 6: "flying", 7: "failure", 8: "expected", 9: "success" };

const youtube = (url = "") => /(?:youtube\.com\/(?:watch\?v=|live\/)|youtu\.be\/)([\w-]{11})/.exec(url)?.[1];

export function toLaunches(answer: unknown): Launch[] {
  const results = (answer as { results?: RawLaunch[] } | null)?.results;
  if (!Array.isArray(results)) throw new Error("A lista de lançamentos chegou em um formato desconhecido");
  return results.flatMap((raw): Launch[] => {
    const latitude = Number(raw.pad?.latitude ?? NaN);
    const longitude = Number(raw.pad?.longitude ?? NaN);
    if (!raw.id || !Number.isFinite(Date.parse(raw.net ?? "")) || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return [];
    const mission = raw.mission?.name ?? raw.name?.split("|")[1]?.trim() ?? "";
    const where = raw.pad?.location?.name ?? "";
    const video = [...(raw.vid_urls ?? [])]
      .filter(({ type, url }) => type?.name === "Official Webcast" && youtube(url))
      .sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99))[0];
    return [
      {
        id: raw.id,
        rocket: raw.rocket?.configuration?.name ?? raw.name?.split("|")[0]?.trim() ?? "Foguete",
        mission,
        about: BY_NAME.find(([pattern]) => pattern.test(mission))?.[1] ?? BY_TYPE[raw.mission?.type ?? ""] ?? "Missão espacial",
        company: raw.launch_service_provider?.name ?? "",
        place: PLACES.find(([pattern]) => pattern.test(where))?.[1] ?? where,
        latitude: Number(latitude.toFixed(3)),
        longitude: Number(longitude.toFixed(3)),
        time: new Date(raw.net!).toISOString(),
        precision: PRECISIONS[raw.net_precision?.abbrev ?? ""] ?? "later",
        status: STATUS[raw.status?.id ?? 0] ?? "undefined",
        video: youtube(video?.url)
      }
    ];
  });
}
