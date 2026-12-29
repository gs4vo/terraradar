export type SheetState = "peek" | "brief" | "half" | "full";

export const PEEK_HEIGHT = 222;
/** Metade da tela, sem passar do que o conteúdo pede. */
export const halfHeight = (available: number) => Math.round(Math.min(436, available * 0.56));
/** A ficha de um lugar mostra só o essencial, sem cobrir o globo. */
export const briefHeight = (available: number) => Math.min(350, available * 0.52);
export const PANEL_WIDTH = 380;
/** O mesmo corte do CSS: a partir daqui o painel vira uma coluna fixa. */
export const isWide = () => innerWidth >= 820;
