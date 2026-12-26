import { Place } from "./sphere";

export interface NewYearCity extends Place {
  name: string;
  country: string;
  zone: string;
}

const city = (name: string, country: string, zone: string, latitude: number, longitude: number): NewYearCity => ({ name, country, zone, latitude, longitude });

/** Pelo menos um lugar conhecido em cada horário do mundo, do primeiro ao último a virar o ano. */
export const CITIES: NewYearCity[] = [
  city("Kiritimati", "Kiribati", "Pacific/Kiritimati", 1.87, -157.43),
  city("Auckland", "Nova Zelândia", "Pacific/Auckland", -36.85, 174.76),
  city("Suva", "Fiji", "Pacific/Fiji", -18.14, 178.44),
  city("Sydney", "Austrália", "Australia/Sydney", -33.87, 151.21),
  city("Nouméa", "Nova Caledônia", "Pacific/Noumea", -22.27, 166.45),
  city("Adelaide", "Austrália", "Australia/Adelaide", -34.93, 138.6),
  city("Brisbane", "Austrália", "Australia/Brisbane", -27.47, 153.03),
  city("Tóquio", "Japão", "Asia/Tokyo", 35.68, 139.69),
  city("Seul", "Coreia do Sul", "Asia/Seoul", 37.57, 126.98),
  city("Pequim", "China", "Asia/Shanghai", 39.9, 116.41),
  city("Singapura", "Singapura", "Asia/Singapore", 1.35, 103.82),
  city("Bangkok", "Tailândia", "Asia/Bangkok", 13.76, 100.5),
  city("Jacarta", "Indonésia", "Asia/Jakarta", -6.21, 106.85),
  city("Yangon", "Mianmar", "Asia/Yangon", 16.87, 96.2),
  city("Daca", "Bangladesh", "Asia/Dhaka", 23.81, 90.41),
  city("Katmandu", "Nepal", "Asia/Kathmandu", 27.72, 85.32),
  city("Nova Délhi", "Índia", "Asia/Kolkata", 28.61, 77.21),
  city("Karachi", "Paquistão", "Asia/Karachi", 24.86, 67),
  city("Cabul", "Afeganistão", "Asia/Kabul", 34.53, 69.17),
  city("Dubai", "Emirados Árabes", "Asia/Dubai", 25.2, 55.27),
  city("Teerã", "Irã", "Asia/Tehran", 35.69, 51.39),
  city("Moscou", "Rússia", "Europe/Moscow", 55.76, 37.62),
  city("Istambul", "Turquia", "Europe/Istanbul", 41.01, 28.98),
  city("Nairóbi", "Quênia", "Africa/Nairobi", -1.29, 36.82),
  city("Cairo", "Egito", "Africa/Cairo", 30.04, 31.24),
  city("Joanesburgo", "África do Sul", "Africa/Johannesburg", -26.2, 28.05),
  city("Atenas", "Grécia", "Europe/Athens", 37.98, 23.73),
  city("Paris", "França", "Europe/Paris", 48.86, 2.35),
  city("Roma", "Itália", "Europe/Rome", 41.9, 12.5),
  city("Berlim", "Alemanha", "Europe/Berlin", 52.52, 13.4),
  city("Lagos", "Nigéria", "Africa/Lagos", 6.52, 3.38),
  city("Londres", "Reino Unido", "Europe/London", 51.51, -0.13),
  city("Lisboa", "Portugal", "Europe/Lisbon", 38.72, -9.14),
  city("Praia", "Cabo Verde", "Atlantic/Cape_Verde", 14.93, -23.51),
  city("Fernando de Noronha", "Brasil", "America/Noronha", -3.85, -32.42),
  city("Rio de Janeiro", "Brasil", "America/Sao_Paulo", -22.97, -43.18),
  city("Buenos Aires", "Argentina", "America/Argentina/Buenos_Aires", -34.6, -58.38),
  city("St. John's", "Canadá", "America/St_Johns", 47.56, -52.71),
  city("Manaus", "Brasil", "America/Manaus", -3.1, -60.02),
  city("La Paz", "Bolívia", "America/La_Paz", -16.49, -68.12),
  city("Nova York", "Estados Unidos", "America/New_York", 40.76, -73.99),
  city("Rio Branco", "Brasil", "America/Rio_Branco", -9.97, -67.81),
  city("Lima", "Peru", "America/Lima", -12.05, -77.04),
  city("Cidade do México", "México", "America/Mexico_City", 19.43, -99.13),
  city("Chicago", "Estados Unidos", "America/Chicago", 41.88, -87.63),
  city("Denver", "Estados Unidos", "America/Denver", 39.74, -104.99),
  city("Los Angeles", "Estados Unidos", "America/Los_Angeles", 34.05, -118.24),
  city("Anchorage", "Estados Unidos", "America/Anchorage", 61.22, -149.9),
  city("Taiohae", "Ilhas Marquesas", "Pacific/Marquesas", -8.91, -140.1),
  city("Honolulu", "Estados Unidos", "Pacific/Honolulu", 21.31, -157.86),
  city("Pago Pago", "Samoa Americana", "Pacific/Pago_Pago", -14.28, -170.7)
];

const DAY = 86_400_000;

/** Quantos milissegundos o relógio de um lugar está à frente do horário universal. */
export function offsetOf(zone: string, at: number): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" })
      .formatToParts(at)
      .map(({ type, value }) => [type, Number(value)])
  );
  return Date.UTC(parts.year!, parts.month! - 1, parts.day, parts.hour, parts.minute, parts.second) - Math.floor(at / 1000) * 1000;
}

export const midnightIn = (zone: string, year: number) => {
  const local = Date.UTC(year, 0, 1);
  return local - offsetOf(zone, local);
};

/** O ano que está chegando, ou acabou de chegar: do dia 29 de dezembro até o mundo inteiro virar. Fora disso, nada. */
export function newYearNear(now: number): number | undefined {
  const year = new Date(now + 5 * DAY).getUTCFullYear();
  const start = Date.UTC(year, 0, 1);
  return now >= start - 3.2 * DAY && now < start + 1.2 * DAY ? year : undefined;
}

export interface Turn {
  at: number;
  cities: NewYearCity[];
}

/** As viradas, em ordem, com os lugares que comemoram juntos. */
export function turnsOf(year: number): Turn[] {
  const groups = new Map<number, NewYearCity[]>();
  for (const place of CITIES) {
    const at = midnightIn(place.zone, year);
    groups.set(at, [...(groups.get(at) ?? []), place]);
  }
  return [...groups].map(([at, cities]) => ({ at, cities })).sort((a, b) => a.at - b.at);
}

export function countdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const two = (value: number) => String(value).padStart(2, "0");
  const days = Math.floor(total / 86_400);
  const clock = `${two(Math.floor(total / 3600) % 24)}:${two(Math.floor(total / 60) % 60)}:${two(total % 60)}`;
  return days > 0 ? `${days} ${days === 1 ? "dia" : "dias"} e ${clock}` : clock;
}
