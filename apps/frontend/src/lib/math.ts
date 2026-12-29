export const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));
export const lerp = (from: number, to: number, amount: number) => from + (to - from) * amount;
/** "05:30" vira 5.5 */
export const clockToHours = (clock: string) => Number(clock.slice(0, 2)) + Number(clock.slice(3, 5)) / 60;
export const prefersReducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export const hourText = (time: number) => new Date(time).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
