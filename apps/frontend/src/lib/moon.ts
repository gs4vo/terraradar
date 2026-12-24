const RAD = Math.PI / 180;

export interface Moon {
  name: string;
  /** Parte iluminada, de 0 a 1. */
  lit: number;
  waxing: boolean;
}

/** Fase da lua (fórmula resumida de Jean Meeus, com erro abaixo de 1%). */
export function moonAt(time: number): Moon {
  const century = (time / 86_400_000 + 2440587.5 - 2451545) / 36_525;
  const elongation = 297.8501921 + 445267.1114034 * century;
  const sun = (357.5291092 + 35999.0502909 * century) * RAD;
  const moon = (134.9633964 + 477198.8675055 * century) * RAD;
  const d = elongation * RAD;
  const angle =
    (((elongation +
      6.289 * Math.sin(moon) -
      2.1 * Math.sin(sun) +
      1.274 * Math.sin(2 * d - moon) +
      0.658 * Math.sin(2 * d) +
      0.214 * Math.sin(2 * moon) +
      0.11 * Math.sin(d)) %
      360) +
      360) %
    360;
  const near = (target: number) => Math.abs(((angle - target + 540) % 360) - 180) < 7;
  const waxing = angle < 180;
  const name = near(0)
    ? "Lua nova"
    : near(90)
      ? "Quarto crescente"
      : near(180)
        ? "Lua cheia"
        : near(270)
          ? "Quarto minguante"
          : waxing
            ? "Lua crescente"
            : "Lua minguante";
  return { name, lit: (1 - Math.cos(angle * RAD)) / 2, waxing };
}

/** Contorno da parte iluminada. No hemisfério sul a lua crescente brilha do lado esquerdo. */
export function moonPath({ lit, waxing }: Moon, southern: boolean, radius: number): string {
  const side = waxing !== southern ? 1 : -1;
  const curve = radius * Math.abs(1 - 2 * lit);
  const outer = side > 0 ? 1 : 0;
  const inner = lit > 0.5 ? outer : 1 - outer;
  return `M0 ${-radius}A${radius} ${radius} 0 0 ${outer} 0 ${radius}A${curve.toFixed(2)} ${radius} 0 0 ${inner} 0 ${-radius}z`;
}
