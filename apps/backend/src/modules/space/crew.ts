export const CREW_URL = "https://ll.thespacedevs.com/2.3.0/expeditions/?is_active=true&mode=detailed&limit=10";

export interface Astronaut {
  id: number;
  name: string;
  /** Código do país, com duas letras. */
  country?: string;
  commander: boolean;
  /** Quando subiu desta vez. */
  since?: string;
  photo?: string;
}

export interface Crew {
  station: "iss" | "tiangong";
  people: Astronaut[];
}

interface RawCrew {
  results?: Array<{
    spacestation?: { name?: string };
    crew?: Array<{
      role?: { role?: string };
      astronaut?: { id?: number; name?: string; in_space?: boolean; last_flight?: string; nationality?: Array<{ alpha_2_code?: string }>; image?: { thumbnail_url?: string } | null };
    }>;
  }>;
}

const PHOTOS = "https://thespacedevs-prod.nyc3.digitaloceanspaces.com/";

/** Na troca de turmas há duas expedições ao mesmo tempo, com pessoas repetidas. */
export function toCrews(answer: unknown): Crew[] {
  const results = (answer as RawCrew | null)?.results;
  if (!Array.isArray(results)) throw new Error("A lista de astronautas chegou em um formato desconhecido");
  return (["iss", "tiangong"] as const)
    .map((station): Crew => {
      const people = new Map<number, Astronaut>();
      for (const { crew } of results.filter(({ spacestation }) => /tiangong/i.test(spacestation?.name ?? "") === (station === "tiangong"))) {
        for (const { role, astronaut } of crew ?? []) {
          if (!astronaut?.id || !astronaut.name || astronaut.in_space === false) continue;
          const photo = astronaut.image?.thumbnail_url;
          people.set(astronaut.id, {
            id: astronaut.id,
            name: astronaut.name,
            country: astronaut.nationality?.[0]?.alpha_2_code,
            commander: role?.role === "Commander" || people.get(astronaut.id)?.commander === true,
            since: astronaut.last_flight,
            photo: photo?.startsWith(PHOTOS) ? photo : undefined
          });
        }
      }
      return { station, people: [...people.values()].sort((a, b) => Number(b.commander) - Number(a.commander)) };
    })
    .filter(({ people }) => people.length > 0);
}
