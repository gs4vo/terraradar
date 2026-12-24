import { hourOf } from "../lib/forecast";
import { clamp } from "../lib/math";

export interface Occasion {
  christmasLights: boolean;
  santa: boolean;
  /** 0 sem fogos, 1 no auge da virada. */
  fireworks: number;
  juneParty: boolean;
}

/** O que há de especial em uma hora ("2026-12-24T21:00", no relógio do lugar). */
export function occasionAt(time: string, inBrazil: boolean): Occasion {
  const monthDay = time.slice(5, 10);
  const hour = hourOf(time);
  return {
    christmasLights: monthDay >= "12-01" || monthDay <= "01-06",
    santa: (monthDay === "12-24" && hour >= 19) || (monthDay === "12-25" && hour < 5),
    fireworks: newYear(monthDay, hour),
    juneParty: inBrazil && monthDay >= "06-01" && monthDay <= "06-30"
  };
}

function newYear(monthDay: string, hour: number): number {
  if (monthDay === "12-31") return hour < 20 ? 0 : clamp(0.2 + (hour - 20) * 0.1);
  if (monthDay !== "01-01" || hour > 2) return 0;
  return [1, 0.5, 0.2][hour]!;
}
