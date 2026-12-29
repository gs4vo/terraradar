export type CameraKind = "beach" | "city" | "nature";

/** Uma câmera do catálogo mundial da Windy. A maioria manda fotos em sequência, e não vídeo. */
export interface WorldCamera {
  id: string;
  title: string;
  place: string;
  country?: string;
  latitude: number;
  longitude: number;
  kind?: CameraKind;
  live: boolean;
  updatedAt: string;
  /** Endereço do player, para usar em um iframe. */
  player: string;
  url: string;
  /** Última foto, em tamanho pequeno. */
  photo?: string;
}
