export type SheetState = "peek" | "brief" | "half" | "full";

export const PEEK_HEIGHT = 156;
export const HALF_FRACTION = 0.52;
/** A ficha de um lugar mostra só o essencial, sem cobrir o globo. */
export const briefHeight = (available: number) => Math.min(350, available * HALF_FRACTION);
export const PANEL_WIDTH = 380;
/** O mesmo corte do CSS: a partir daqui o painel vira uma coluna fixa. */
export const isWide = () => innerWidth >= 820;
