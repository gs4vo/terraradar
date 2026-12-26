import { toDirection, View, viewFrom } from "./astro";

/** Se o aparelho deixa saber para onde está virado. */
export type Aim = "sensor" | "drag";

interface CompassEvent extends DeviceOrientationEvent {
  /** Só no iPhone: para onde aponta o topo do aparelho, a partir do norte da bússola. */
  webkitCompassHeading?: number;
}

/** O iPhone só pergunta se a pessoa deixa quando o pedido sai de um toque dela. */
export async function askForSensor(): Promise<Aim> {
  if (typeof DeviceOrientationEvent === "undefined") return "drag";
  const { requestPermission } = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
  if (!requestPermission) return "sensor";
  try {
    return (await requestPermission.call(DeviceOrientationEvent)) === "granted" ? "sensor" : "drag";
  } catch {
    return "drag";
  }
}

const between = (from: number, to: number) => ((((to - from + 180) % 360) + 360) % 360) - 180;

/** Avisa a cada movimento para onde a tela está virada, com o norte da bússola. */
export function followSensor(onView: (view: View) => void): () => void {
  const absolute = "ondeviceorientationabsolute" in window;
  const name = absolute ? "deviceorientationabsolute" : "deviceorientation";
  let offset: number | undefined;

  const listen = (raw: Event) => {
    const { alpha, beta, gamma, webkitCompassHeading: heading } = raw as CompassEvent;
    if (alpha === null || beta === null || gamma === null) return;
    const screen = globalThis.screen.orientation?.angle ?? 0;
    if (!absolute) {
      // No iPhone o giro começa de um ponto qualquer: a bússola diz quanto falta até o norte.
      if (heading === undefined || heading < 0) return;
      const { up } = viewFrom(alpha, beta, gamma, 0);
      // Com o aparelho quase em pé o topo dele aponta para cima, e a bússola deixa de ser confiável.
      if (offset === undefined || Math.abs(up[2]) < 0.8) {
        const target = -between(toDirection(up).azimuth, heading);
        offset = offset === undefined ? target : offset + between(offset, target) * 0.1;
      }
    }
    onView(viewFrom(alpha + (offset ?? 0), beta, gamma, screen));
  };
  addEventListener(name, listen);
  return () => removeEventListener(name, listen);
}
