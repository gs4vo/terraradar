import { isNight, sunEvent } from "../world/night";
import list from "./cameras.json";

export type CameraKind = "city" | "beach" | "nature" | "animals" | "volcano" | "aurora" | "space";

export interface Camera {
  id: string;
  title: string;
  place: string;
  country?: string;
  latitude: number;
  longitude: number;
  kind?: CameraKind;
  live: boolean;
  /** Endereço do vídeo, para um iframe. */
  player: string;
  credit: string;
  url: string;
  /** Hora da última foto, nas câmeras que não são vídeo. */
  updatedAt?: string;
  /** Uma foto pequena, para reconhecer o lugar antes de abrir. */
  photo?: string;
  /** Presa na Estação Espacial: não fica parada em um lugar. */
  orbit?: boolean;
  /** Mostra o céu: fica melhor no escuro. */
  night?: boolean;
  /** Desenho no mapa, quando não é uma câmera. */
  icon?: "tv" | "buoy" | "ground" | "shaking" | "person" | "meteor" | "party" | "waiting" | "wet" | "dry" | "rocket" | "antenna";
}

export type CameraFilter = "all" | "sun" | "BR" | CameraKind;

export const CAMERA_FILTERS: Array<[CameraFilter, string]> = [
  ["all", "Todas"],
  ["sun", "Sol nascendo ou se pondo"],
  ["BR", "Brasil"],
  ["beach", "Praias"],
  ["animals", "Bichos"],
  ["volcano", "Vulcões"],
  ["city", "Cidades"],
  ["aurora", "Aurora"],
  ["nature", "Natureza"],
  ["space", "Espaço"]
];

/** Os filtros que a Windy também sabe separar. */
export const WINDY_GROUPS: CameraFilter[] = ["all", "sun", "BR", "beach", "city", "nature"];

/** A da Estação Espacial que aparece junto com as câmeras da Terra. */
export const STATION_CAMERA = "iss";

export const youtubePlayer = (video?: string, channel = "") =>
  `https://www.youtube-nocookie.com/embed/${video ?? "live_stream"}?${new URLSearchParams({
    ...(video ? {} : { channel }),
    autoplay: "1",
    mute: "1",
    playsinline: "1",
    rel: "0",
    enablejsapi: "1"
  })}`;

/**
 * Só transmissões que o próprio dono publica e deixa mostrar em outros sites.
 * `npm run cameras` confere se continuam no ar.
 */
const ALL: Camera[] = list.map(({ video, channel, kind, ...camera }) => ({
  ...camera,
  kind: kind as CameraKind,
  live: true,
  photo: video && `https://i.ytimg.com/vi/${video}/mqdefault.jpg`,
  player: youtubePlayer(video, channel),
  url: video ? `https://www.youtube.com/watch?v=${video}` : `https://www.youtube.com/channel/${channel}/live`
}));

/** As outras janelas da estação ficam só na ficha dela e em Espaço. */
export const CAMERAS = ALL.filter(({ id, orbit }) => !orbit || id === STATION_CAMERA);
export const STATION_CAMERAS = ALL.filter(({ orbit }) => orbit);

export function matches(camera: Camera, filter: CameraFilter, now: number): boolean {
  if (filter === "all") return true;
  if (filter === "BR") return camera.country === "BR";
  return filter === "sun" ? sunNow(camera, now) !== undefined : camera.kind === filter;
}

/** O sol está nascendo ou se pondo na frente desta câmera? */
export const sunNow = (camera: Camera, now: number) =>
  camera.orbit ? undefined : sunEvent(camera.latitude, camera.longitude, now);

/** A da estação dá a volta na Terra: o sol dela não é o do mapa. */
export const looksDark = (camera: Camera, now: number) => !camera.orbit && isNight(camera.latitude, camera.longitude, now);

export const likesNight = (camera: Camera) => camera.kind === "aurora" || camera.night === true;

/** Aurora e estrelas só aparecem no escuro; o resto fica melhor com luz do dia. */
const worthNow = (camera: Camera, now: number) => looksDark(camera, now) === likesNight(camera);

export const bestFirst = (cameras: Camera[], now: number) => [
  ...cameras.filter((camera) => worthNow(camera, now)),
  ...cameras.filter((camera) => !worthNow(camera, now))
];

/** A nossa seleção, depois as da Windy sem repetir: primeiro as de vídeo ao vivo. */
export function join(chosen: Camera[], windy: Camera[]): Camera[] {
  const unique = [...new Map(windy.map((camera) => [camera.id, camera])).values()];
  return [...chosen, ...unique.filter(({ live }) => live), ...unique.filter(({ live }) => !live)];
}

/** Uma câmera qualquer, diferente da que já está aberta. */
export function surprise(cameras: Camera[], now: number, current?: string, random = Math.random()): Camera | undefined {
  const all = cameras.filter(({ id }) => id !== current);
  const good = all.filter((camera) => worthNow(camera, now));
  const others = good.length > 0 ? good : all;
  return others[Math.floor(random * others.length)];
}

/** As de imagem mais bonita e sem letreiros por cima: abrem a tela. */
const SHOWCASE = ["sydney", "floripa-ponte", "times-square", "fuji", "veneza-rialto", "kilauea", "recife-utila", "namib", "everest", "jerusalem", "bc-barra-sul", "monterey-aguas", "etosha", "ilulissat", "pinguins-tova", "abbey-road"];

/** Para a faixa do alto: as da vitrine primeiro, depois a ordem de sempre. Só entra quem tem foto. */
export function featured(cameras: Camera[], now: number, count = 8): Camera[] {
  const pictured = bestFirst(cameras, now).filter(({ photo }) => photo);
  const shown = new Set(SHOWCASE);
  return [...pictured.filter(({ id }) => shown.has(id)), ...pictured.filter(({ id }) => !shown.has(id))].slice(0, count);
}
