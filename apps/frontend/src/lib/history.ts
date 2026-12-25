import { WorldEvent } from "./types";

/** Um ciclone traz a hora de cada ponto da rota. */
export type PastEvent = WorldEvent & { times?: number[] };

export interface WorldHistory {
  from: number;
  to: number;
  events: PastEvent[];
}

const DAY = 86_400_000;
/** Um terremoto fica no mapa, sumindo aos poucos, por este tempo. */
export const QUAKE_LINGER = 2 * DAY;
/** A última medição de um ciclone ou vulcão ainda vale por um dia. */
const STAY = DAY;

/** O que estava acontecendo em um momento do passado, como estava naquela hora. */
export function eventsAt(events: PastEvent[], at: number): WorldEvent[] {
  return events.flatMap((event): WorldEvent[] => {
    const time = Date.parse(event.time);
    if (event.kind === "quake") return time <= at && at - time < QUAKE_LINGER ? [event] : [];
    if (event.kind !== "storm") return time <= at && at - time < 5 * STAY ? [event] : [];
    const { times = [], track = [] } = event;
    const passed = times.filter((moment) => moment <= at).length;
    const last = track[passed - 1];
    if (!last || at - times[passed - 1]! > STAY) return [];
    return [{ ...event, ended: false, longitude: last[0], latitude: last[1], track: track.slice(0, passed) }];
  });
}
