import { useEffect, useState } from "react";

const currentSlot = (ms: number) => Math.floor(Date.now() / ms) * ms;

/** Relógio que só muda de tempos em tempos, inclusive ao voltar para o app depois de horas. */
export function useSlot(ms: number): number {
  const [slot, setSlot] = useState(() => currentSlot(ms));
  useEffect(() => {
    const refresh = () => setSlot(currentSlot(ms));
    const timer = setInterval(refresh, Math.min(ms, 30_000));
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [ms]);
  return slot;
}
