import { LandscapeId } from "./landscapes";

/** O nome de cada desenho, como completa a frase "Hoje o desenho é…". */
export const SCENERY: Record<LandscapeId, string> = {
  "sao-paulo": "de São Paulo",
  rio: "do Rio de Janeiro",
  brasilia: "de Brasília",
  salvador: "de Salvador",
  fortaleza: "de Fortaleza",
  "belo-horizonte": "de Belo Horizonte",
  manaus: "de Manaus",
  curitiba: "de Curitiba",
  recife: "do Recife",
  "porto-alegre": "de Porto Alegre",
  florianopolis: "de Florianópolis",
  metropole: "de uma cidade grande",
  "metropole-praia": "de uma cidade grande na praia",
  praia: "de uma praia",
  "metropole-porto": "de uma cidade com porto",
  porto: "de um porto",
  serra: "de uma serra",
  interior: "do interior"
};

/** Um desenho qualquer, sem repetir o último. */
export function randomScenery(last?: LandscapeId, random = Math.random()): LandscapeId {
  const options = (Object.keys(SCENERY) as LandscapeId[]).filter((id) => id !== last);
  return options[Math.min(options.length - 1, Math.floor(random * options.length))]!;
}
