import { Ctx, dot, stroke } from "./draw";

/** O personagem que a pessoa montou para andar na paisagem. */
export interface Me {
  skin: string;
  hair: string;
  hairStyle: "short" | "long" | "curly" | "bald";
  shirt: string;
  pet: "none" | "dog" | "cat";
  fur: string;
  car: string;
}

export const ME_OPTIONS = {
  skin: ["#f6d3b3", "#e0a878", "#b97a4b", "#8d5a3b", "#5f3b28"],
  hair: ["#2a1d17", "#6b3f22", "#c98a3d", "#e9cf8a", "#b8452c", "#b9bec7", "#7a4fd0"],
  shirt: ["#e8503a", "#ffd257", "#2fa58a", "#3f8fd6", "#b06ad8", "#f29bb7", "#f4f4f0", "#20264f"],
  fur: ["#c98d63", "#3a2b25", "#f1e3cf", "#8f8f98", "#e39a4a"],
  car: ["#e8503a", "#ffc63d", "#2fa58a", "#3f8fd6", "#f29bb7", "#f4f4f0", "#20264f"]
} as const;

export const NEW_ME: Me = { skin: "#e0a878", hair: "#2a1d17", hairStyle: "short", shirt: "#e8503a", pet: "dog", fur: "#c98d63", car: "#ffc63d" };

/** Vale só o que está nas opções: o que foi guardado no aparelho pode ser de uma versão antiga. */
export function validMe(stored: unknown): Me | undefined {
  if (typeof stored !== "object" || stored === null) return undefined;
  const me = { ...NEW_ME, ...(stored as Partial<Me>) };
  const colors = (Object.keys(ME_OPTIONS) as Array<keyof typeof ME_OPTIONS>).every((key) => (ME_OPTIONS[key] as readonly string[]).includes(me[key]));
  return colors && ["short", "long", "curly", "bald"].includes(me.hairStyle) && ["none", "dog", "cat"].includes(me.pet) ? me : undefined;
}

interface Pose {
  seconds: number;
  direction: 1 | -1;
  wet: boolean;
  /** Deixa a cor mais escura à noite. */
  shade: (color: string) => string;
}

/** Desenha com os pés em (0, 0), em um tamanho parecido com o das outras pessoas da rua. */
export function drawMe(g: Ctx, me: Me, { seconds, direction, wet, shade }: Pose): void {
  g.save();
  g.scale(direction, 1);
  g.lineCap = g.lineJoin = "round";
  if (me.pet !== "none") pet(g, me, seconds, shade);

  const swing = Math.sin(seconds * 6.5) * 2.8;
  const bounce = Math.abs(Math.cos(seconds * 6.5)) * 0.5;
  g.translate(0, -bounce);
  g.lineWidth = 2.3;
  g.strokeStyle = shade("#2d3561");
  stroke(g, 0, -7, swing, bounce);
  stroke(g, 0, -7, -swing, bounce);
  g.strokeStyle = shade("#f4f4f0");
  g.lineWidth = 1.8;
  stroke(g, swing, bounce, swing + 1.3, bounce);
  stroke(g, -swing, bounce, -swing + 1.3, bounce);

  g.strokeStyle = shade(me.skin);
  g.lineWidth = 1.6;
  stroke(g, 0, -12, wet ? -2 : -swing * 0.9, -8);
  g.strokeStyle = shade(me.shirt);
  g.lineWidth = 4.6;
  stroke(g, 0, -8, 0, -11.8);
  g.strokeStyle = shade(me.skin);
  g.lineWidth = 1.6;
  if (wet) stroke(g, 0, -12, 3, -10, 3.5, -15);
  else stroke(g, 0, -12, me.pet === "none" ? swing * 0.9 : 2.6, -8.5);

  const hair = shade(me.hair);
  g.fillStyle = hair;
  if (me.hairStyle === "long") {
    g.beginPath();
    g.roundRect(-3.4, -19, 4.6, 7.4, 2);
    g.fill();
  }
  if (me.hairStyle === "curly") for (const [x, y] of [[-2.6, -17], [-2.4, -19], [-0.4, -20.2], [1.7, -19.6]] as const) dot(g, x, y, 1.9);
  g.fillStyle = shade(me.skin);
  dot(g, 0, -17, 2.9);
  if (me.hairStyle !== "bald") {
    g.fillStyle = hair;
    g.beginPath();
    g.arc(0, -17.5, 3.05, Math.PI * 0.95, Math.PI * 1.9);
    g.fill();
  }
  g.fillStyle = "#1b1d2a";
  dot(g, 1.5, -17, 0.45);

  if (wet) {
    g.strokeStyle = "#ffffff";
    g.lineWidth = 1;
    stroke(g, 3.5, -13, 3.5, -24);
    g.fillStyle = shade("#ffd257");
    g.beginPath();
    g.arc(2.5, -21.500, 9.5, Math.PI, 0);
    g.fill();
  }
  g.restore();
}

function pet(g: Ctx, { pet: kind, fur }: Me, seconds: number, shade: (color: string) => string): void {
  const step = Math.sin(seconds * 9) * 1.5;
  const color = shade(fur);
  if (kind === "dog") {
    g.strokeStyle = "#ffffff99";
    g.lineWidth = 0.7;
    stroke(g, 2.6, -8.5, 13, -5.5);
  }
  const x = kind === "dog" ? 0 : 1;
  g.strokeStyle = color;
  g.lineWidth = kind === "dog" ? 3.2 : 2.6;
  stroke(g, 9 + x, -4.3, 14 + x, -4.3);
  g.lineWidth = 1.3;
  stroke(g, 9.5 + x, -3, 9.5 + x + step, 0);
  stroke(g, 13.5 + x, -3, 13.5 + x - step, 0);
  const wag = Math.sin(seconds * (kind === "dog" ? 14 : 3)) * 1.1;
  if (kind === "dog") stroke(g, 8.5, -5, 6.6 + wag * 0.4, -8 + wag * 0.3);
  else stroke(g, 9.2, -4.6, 7.6, -7, 8.4 + wag, -10);
  g.fillStyle = color;
  dot(g, 15.7 + x, -6.4, kind === "dog" ? 2.2 : 2);
  g.beginPath();
  if (kind === "dog") {
    g.ellipse(14.300, -6.300, 1, 1.9, 0.3, 0, Math.PI * 2);
    g.ellipse(17.8, -5.8, 1.3, 0.9, 0, 0, Math.PI * 2);
  } else {
    g.moveTo(15, -7.700);
    g.lineTo(15.400, -10.200);
    g.lineTo(16.700, -8.300);
    g.lineTo(18.200, -10.100);
    g.lineTo(18.400, -7.300);
  }
  g.fill();
  g.fillStyle = "#1b1d2a";
  dot(g, 16.5 + x, -6.8, 0.4);
  if (kind === "dog") dot(g, 19, -6.1, 0.5);
}
