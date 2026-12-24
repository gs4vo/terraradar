export type Sky = "sun" | "partly" | "cloud" | "fog" | "rain" | "snow" | "storm";

/** Códigos WMO usados pelo Open-Meteo. */
export function describe(code: number): { label: string; sky: Sky } {
  if (code === 0) return { label: "Céu limpo", sky: "sun" };
  if (code === 1) return { label: "Poucas nuvens", sky: "partly" };
  if (code === 2) return { label: "Parcialmente nublado", sky: "partly" };
  if (code === 3) return { label: "Nublado", sky: "cloud" };
  if (code < 50) return { label: "Neblina", sky: "fog" };
  if (code < 60) return { label: "Garoa", sky: "rain" };
  if (code === 65 || code === 82) return { label: "Chuva forte", sky: "rain" };
  if (code < 70) return { label: "Chuva", sky: "rain" };
  if (code < 80 || code === 85 || code === 86) return { label: "Neve", sky: "snow" };
  if (code < 85) return { label: "Pancadas de chuva", sky: "rain" };
  return { label: code > 95 ? "Tempestade com granizo" : "Tempestade", sky: "storm" };
}
