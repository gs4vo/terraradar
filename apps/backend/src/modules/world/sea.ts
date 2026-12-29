import { Beach } from "./world.types";

const API = "https://marine-api.open-meteo.com/v1/marine";

/** Praias conhecidas: primeiro o litoral do Brasil, do norte para o sul, depois o resto do mundo. */
export const BEACHES: Array<Pick<Beach, "name" | "place" | "latitude" | "longitude">> = [
  { name: "Salinópolis", place: "Pará", latitude: -0.59, longitude: -47.33 },
  { name: "Jericoacoara", place: "Ceará", latitude: -2.78, longitude: -40.51 },
  { name: "Praia do Futuro", place: "Fortaleza", latitude: -3.74, longitude: -38.44 },
  { name: "Ponta Negra", place: "Natal", latitude: -5.88, longitude: -35.16 },
  { name: "Fernando de Noronha", place: "Pernambuco", latitude: -3.84, longitude: -32.43 },
  { name: "Porto de Galinhas", place: "Pernambuco", latitude: -8.5, longitude: -34.99 },
  { name: "Maragogi", place: "Alagoas", latitude: -9.01, longitude: -35.2 },
  { name: "Porto da Barra", place: "Salvador", latitude: -13.01, longitude: -38.53 },
  { name: "Porto Seguro", place: "Bahia", latitude: -16.44, longitude: -39.05 },
  { name: "Guarapari", place: "Espírito Santo", latitude: -20.67, longitude: -40.49 },
  { name: "Copacabana", place: "Rio de Janeiro", latitude: -22.98, longitude: -43.18 },
  { name: "Ubatuba", place: "São Paulo", latitude: -23.47, longitude: -45.04 },
  { name: "Santos", place: "São Paulo", latitude: -23.98, longitude: -46.31 },
  { name: "Balneário Camboriú", place: "Santa Catarina", latitude: -26.99, longitude: -48.62 },
  { name: "Joaquina", place: "Florianópolis", latitude: -27.63, longitude: -48.44 },
  { name: "Torres", place: "Rio Grande do Sul", latitude: -29.34, longitude: -49.71 },
  { name: "Punta del Este", place: "Uruguai", latitude: -34.97, longitude: -54.93 },
  { name: "Cancún", place: "México", latitude: 21.13, longitude: -86.74 },
  { name: "Miami", place: "Estados Unidos", latitude: 25.79, longitude: -80.12 },
  { name: "Waikiki", place: "Havaí", latitude: 21.27, longitude: -157.83 },
  { name: "Nazaré", place: "Portugal", latitude: 39.6, longitude: -9.1 },
  { name: "Ibiza", place: "Espanha", latitude: 38.88, longitude: 1.42 },
  { name: "Santorini", place: "Grécia", latitude: 36.35, longitude: 25.48 },
  { name: "Cidade do Cabo", place: "África do Sul", latitude: -33.95, longitude: 18.37 },
  { name: "Maldivas", place: "Oceano Índico", latitude: 4.17, longitude: 73.52 },
  { name: "Phuket", place: "Tailândia", latitude: 7.89, longitude: 98.28 },
  { name: "Bondi", place: "Sydney, Austrália", latitude: -33.89, longitude: 151.28 },
  { name: "Ushuaia", place: "Argentina", latitude: -54.85, longitude: -68.1 }
];

export type SeaResponse = Array<{ current?: { sea_surface_temperature?: number | null; wave_height?: number | null } }>;

/** Um pedido só para todas as praias. */
export function seaUrl(): string {
  const query = new URLSearchParams({
    latitude: BEACHES.map(({ latitude }) => latitude).join(),
    longitude: BEACHES.map(({ longitude }) => longitude).join(),
    current: "sea_surface_temperature,wave_height",
    cell_selection: "sea"
  });
  return `${API}?${query}`;
}

/** A resposta vem na mesma ordem do pedido. Praia sem medida fica de fora. */
export function toBeaches(response: SeaResponse): Beach[] {
  if (!Array.isArray(response) || response.length !== BEACHES.length) throw new Error("A água do mar veio em um formato desconhecido");
  const beaches = BEACHES.flatMap((beach, index): Beach[] => {
    const { sea_surface_temperature: celsius, wave_height: waves } = response[index]?.current ?? {};
    return typeof celsius === "number" ? [{ ...beach, celsius, waveMeters: typeof waves === "number" ? waves : undefined }] : [];
  });
  if (beaches.length === 0) throw new Error("Nenhuma praia veio com temperatura");
  return beaches;
}
