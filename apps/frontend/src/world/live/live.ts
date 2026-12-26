import { Camera } from "../../lib/cameras";
import { City } from "../../lib/types";

/** Os modos do botão Ao vivo que têm painel próprio. A virada do ano só existe perto do dia 31. */
export type LiveKind = "ocean" | "ground" | "space" | "people" | "party";

export const LIVE_TITLES: Record<LiveKind, string> = {
  ocean: "No meio do oceano",
  ground: "O pulso da Terra",
  space: "Pedras do espaço",
  people: "Quem está aqui",
  party: "A virada pelo mundo"
};

export interface LiveProps {
  /** O ponto escolhido no mapa ou na lista. */
  picked?: string;
  now: number;
  city: City;
  /** Escolhe um ponto, e o globo vai até ele. Sem nada, volta para a lista. */
  onPick: (id?: string) => void;
  /** O que desenhar no mapa. */
  onPoints: (points: Camera[]) => void;
}
