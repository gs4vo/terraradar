import { City } from "./types";

const br = (id: string, name: string, region: string, latitude: number, longitude: number, population: number): City => ({
  id,
  name,
  region,
  country: "Brasil",
  countryCode: "BR",
  latitude,
  longitude,
  population
});

export const SUGGESTED: City[] = [
  br("3448439", "São Paulo", "São Paulo", -23.5475, -46.63611, 12_400_232),
  br("3451190", "Rio de Janeiro", "Rio de Janeiro", -22.90642, -43.18223, 6_747_815),
  br("3469058", "Brasília", "Distrito Federal", -15.77972, -47.92972, 2_207_718),
  br("3450554", "Salvador", "Bahia", -12.97111, -38.51083, 2_711_840),
  br("3399415", "Fortaleza", "Ceará", -3.71722, -38.54306, 2_400_000),
  br("3470127", "Belo Horizonte", "Minas Gerais", -19.92083, -43.93778, 2_721_564),
  br("3663517", "Manaus", "Amazonas", -3.10194, -60.025, 2_219_580),
  br("3464975", "Curitiba", "Paraná", -25.42778, -49.27306, 1_948_626),
  br("3390760", "Recife", "Pernambuco", -8.05389, -34.88111, 1_653_461),
  br("3452925", "Porto Alegre", "Rio Grande do Sul", -30.03283, -51.23019, 1_488_252),
  br("3463237", "Florianópolis", "Santa Catarina", -27.59667, -48.54917, 508_826)
];

const BY_TIMEZONE: Record<string, string> = {
  "America/Bahia": "Salvador",
  "America/Recife": "Recife",
  "America/Fortaleza": "Fortaleza",
  "America/Manaus": "Manaus"
};

/** Primeiro acesso: chute educado pelo fuso do aparelho, sem pedir permissão nenhuma. */
export function defaultCity(timezone = Intl.DateTimeFormat().resolvedOptions().timeZone): City {
  const name = BY_TIMEZONE[timezone] ?? "São Paulo";
  return SUGGESTED.find((city) => city.name === name) ?? SUGGESTED[0]!;
}

export const cityDetail = (city: City) =>
  [city.region === city.name ? undefined : city.region, city.country].filter(Boolean).join(", ");

export const isSameCity = (a: City, b: City) =>
  a.id === b.id || (a.name === b.name && Math.hypot(a.latitude - b.latitude, a.longitude - b.longitude) < 0.4);
