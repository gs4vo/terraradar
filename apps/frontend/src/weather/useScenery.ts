import { useEffect, useState } from "react";
import { readStored, writeStored } from "../lib/storage";
import { LandscapeId } from "../scene/landscapes";
import { randomScenery } from "../scene/scenery";

const FRAME_TURN = 10 * 60_000;

/** O desenho ao fundo: sorteado a cada visita, a cada troca de cidade e, no modo quadro, de tempos em tempos. */
export function useScenery(cityId: string, framed: boolean) {
  const [drawn, setDrawn] = useState(() => ({ cityId, scenery: randomScenery(readStored<LandscapeId>("scenery")) }));
  if (drawn.cityId !== cityId) setDrawn({ cityId, scenery: randomScenery(drawn.scenery) });
  const change = () => setDrawn((current) => ({ ...current, scenery: randomScenery(current.scenery) }));

  useEffect(() => writeStored("scenery", drawn.scenery), [drawn.scenery]);
  useEffect(() => {
    if (!framed) return;
    const timer = setInterval(change, FRAME_TURN);
    return () => clearInterval(timer);
  }, [framed]);

  return { scenery: drawn.scenery, change };
}
