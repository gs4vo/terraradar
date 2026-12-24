export type SheetState = "peek" | "half" | "full";

export const PEEK_HEIGHT = 156;
export const HALF_FRACTION = 0.52;
export const PANEL_WIDTH = 380;
/** O mesmo corte do CSS: a partir daqui o painel vira uma coluna fixa. */
export const isWide = () => innerWidth >= 820;
