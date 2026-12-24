import { BRAZIL_CITIES } from "./brazil.data";
import { City } from "./cities.types";

const STATES: Record<string, string> = {
  AC: "Acre", AL: "Alagoas", AM: "Amazonas", AP: "Amapá", BA: "Bahia", CE: "Ceará", DF: "Distrito Federal",
  ES: "Espírito Santo", GO: "Goiás", MA: "Maranhão", MG: "Minas Gerais", MS: "Mato Grosso do Sul", MT: "Mato Grosso",
  PA: "Pará", PB: "Paraíba", PE: "Pernambuco", PI: "Piauí", PR: "Paraná", RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte", RO: "Rondônia", RR: "Roraima", RS: "Rio Grande do Sul", SC: "Santa Catarina",
  SE: "Sergipe", SP: "São Paulo", TO: "Tocantins"
};
const LIMIT = 20;

interface Entry {
  key: string;
  state: string;
  city: City;
}

/** Sem acento, apóstrofo nem maiúscula: "sao joao" acha "São João". */
export const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’\-.,/]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

let entries: Entry[] | undefined;
function brazil(): Entry[] {
  entries ??= BRAZIL_CITIES.split("\n").map((line) => {
    const [name = "", state = "", latitude, longitude, population, id = ""] = line.split("|");
    return {
      key: normalize(name),
      state,
      city: {
        id,
        name,
        region: STATES[state],
        country: "Brasil",
        countryCode: "BR",
        latitude: Number(latitude),
        longitude: Number(longitude),
        population: Number(population) || undefined
      }
    };
  });
  return entries;
}

/** Quanto o nome combina com o que foi digitado: 0 é nada, 3 é igual. */
export function nameMatch(name: string, query: string): number {
  if (name === query) return 3;
  if (name.startsWith(query)) return 2;
  return name.includes(` ${query}`) ? 1 : 0;
}

/** Acha municípios pelo começo do nome, com a sigla do estado opcional no fim ("toledo pr"). */
export function searchBrazil(text: string): City[] {
  const query = normalize(text);
  const [, short, state] = /^(.+) ([a-z]{2})$/.exec(query) ?? [];
  const uf = state?.toUpperCase();

  // A lista já vem da cidade mais populosa para a menos.
  const find = (wanted: string, onlyState?: string) =>
    brazil().filter((entry) => (!onlyState || entry.state === onlyState) && nameMatch(entry.key, wanted) > 0);
  const byState = short && uf && uf in STATES ? find(short, uf) : [];
  const found = byState.length > 0 ? byState : find(query);
  const wanted = byState.length > 0 ? short! : query;
  return found
    .sort((a, b) => cityWeight(b.city, wanted) - cityWeight(a.city, wanted))
    .slice(0, LIMIT)
    .map(({ city }) => city);
}

/** Combinação do nome primeiro, depois Brasil e tamanho. */
export function cityWeight(city: City, query: string): number {
  return (
    nameMatch(normalize(city.name), normalize(query)) +
    Math.log10((city.population ?? 0) + 10) +
    (city.countryCode === "BR" ? 2 : 0)
  );
}
