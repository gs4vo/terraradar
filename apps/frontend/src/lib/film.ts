/** Imagens de mapa que se sucedem no tempo: o radar de chuva e as fotos de satélite. */
export interface Film {
  /** Da mais antiga para a mais nova. */
  frames: Array<{ time: number; tiles: string }>;
  tileSize: number;
  /** Mais perto que isso não há imagem nova: o mapa amplia a última. */
  maxZoom: number;
  opacity: number;
  /** As imagens cobrem tudo, sem partes transparentes. */
  solid?: boolean;
  /** Camada do mapa que fica logo acima. */
  below: string;
  backdrop?: { tiles: string; tileSize: number; maxZoom: number; opacity: number; below: string };
}
