import { LEVEL_NAMES } from "./alerts";
import { moonAt } from "./moon";
import { Asteroid, farText, moonText, sizeText, whenText } from "./planet";
import { passSentence } from "./station";
import { City, Forecast, SkySnapshot, StationPass, WorldEvent } from "./types";
import { ago, ALERT_COLORS, isActive, KINDS, magnitudeText, quakeColor } from "./worldEvents";

const DAY = 86_400_000;
const NEAR_KM = 1500;
const RAD = Math.PI / 180;

/** Para onde o globo vira em cada cartão. */
export type StoryPlace = { event: WorldEvent; zoom: number } | { longitude: number; latitude: number; zoom: number } | "station" | "world";

export interface Story {
  id: string;
  kicker: string;
  title: string;
  text: string;
  color: string;
  symbol: string;
  place: StoryPlace;
}

interface Input {
  events: WorldEvent[];
  city: City;
  now: number;
  sky?: SkySnapshot;
  passes?: StationPass[];
  asteroids?: Asteroid[];
  /** Previsão da cidade, se já estiver no aparelho: dá o fuso e as nuvens. */
  forecast?: Pick<Forecast, "utcOffsetSeconds" | "hours">;
}

export function distanceKm(a: Pick<City, "latitude" | "longitude">, b: Pick<City, "latitude" | "longitude">): number {
  const h =
    Math.sin(((b.latitude - a.latitude) * RAD) / 2) ** 2 +
    Math.cos(a.latitude * RAD) * Math.cos(b.latitude * RAD) * Math.sin(((b.longitude - a.longitude) * RAD) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

const count = (total: number, one: string, many: string) => `${total.toLocaleString("pt-BR")} ${total === 1 ? one : many}`;
const GLOBE = '<circle cx="12" cy="12" r="9" fill="none" stroke="#fff" stroke-width="2"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18" fill="none" stroke="#fff" stroke-width="2"/>';
const MOON = '<path d="M19 14.5A8 8 0 0 1 9.5 5 8 8 0 1 0 19 14.5z" fill="#fff"/>';
const ROCK = '<circle cx="8.5" cy="15.5" r="4.5" fill="#fff"/><path d="M13 10l7-7M15.5 14l4-4M10 8.5l4-4" stroke="#fff" stroke-width="2" stroke-linecap="round"/>';
const PIN = '<path d="M12 21s7-6.5 7-12A7 7 0 0 0 5 9c0 5.5 7 12 7 12z" fill="#fff"/>';

/** O dia da Terra em poucos cartões, montados só com os dados que o app já tem. */
export function storiesOf({ events, city, now, sky, passes, forecast, asteroids }: Input): Story[] {
  const of = (kind: WorldEvent["kind"]) => events.filter((event) => event.kind === kind);
  const recent = (event: WorldEvent, days: number) => now - Date.parse(event.time) <= days * DAY;
  const about = (event: WorldEvent, kicker: string, text: string, title = event.title): Story => ({
    id: event.id,
    kicker,
    title,
    text,
    color: event.kind === "quake" ? quakeColor(event.magnitude ?? 0) : event.kind === "alert" ? ALERT_COLORS[event.level ?? 1] : KINDS[event.kind].color,
    symbol: event.kind === "quake" ? "" : KINDS[event.kind].symbol,
    // Terremoto costuma ser em alto-mar: de longe dá para ver a costa. O ciclone precisa mostrar o caminho.
    place: { event, zoom: event.kind === "quake" ? 1.8 : event.kind === "storm" ? 3.6 : 4.2 }
  });
  const stories: Story[] = [];

  const quakes = of("quake");
  const today = quakes.filter((event) => recent(event, 1));
  const floods = of("flood");
  const storms = of("storm").filter((event) => !event.ended);
  const volcanoes = of("volcano");
  const summary = [
    today.length > 0 && `${count(today.length, "terremoto", "terremotos")} nas últimas 24 horas`,
    storms.length > 0 && count(storms.length, "ciclone ativo", "ciclones ativos"),
    floods.length > 0 && count(floods.length, "enchente", "enchentes")
  ].filter((part) => part !== false);
  const date = new Date(now).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  stories.push({
    id: "intro",
    kicker: date.charAt(0).toUpperCase() + date.slice(1),
    title: "A Terra hoje",
    text: summary.length > 0 ? `${join(summary)}. Veja o que mais chamou a atenção.` : "Um dia calmo no planeta.",
    color: "#2b6cb0",
    symbol: GLOBE,
    place: "world"
  });

  for (const event of of("tsunami")) {
    stories.push(about(event, "Atenção", `${event.place ?? "No mar"}, ${ago(event.time, now)}. Quem está no litoral da região deve seguir as autoridades locais.`));
  }

  const strongest = largest(today.length > 0 ? today : quakes, (event) => event.magnitude ?? 0);
  if (strongest) {
    const depth =
      strongest.depthKm === undefined
        ? ""
        : strongest.depthKm < 70
          ? ` Foi raso, a ${strongest.depthKm} km de profundidade: assim o chão treme mais.`
          : ` Foi fundo, a ${strongest.depthKm} km: assim o tremor chega mais fraco à superfície.`;
    stories.push(
      about(
        strongest,
        today.length > 0 ? "O maior terremoto em 24 horas" : "O maior terremoto da semana",
        `${strongest.place ?? "No mar"}, ${ago(strongest.time, now)}.${depth}`,
        `Magnitude ${magnitudeText(strongest.magnitude)}`
      )
    );
  }

  const alerts = of("alert").filter((event) => isActive(event, now) && Date.parse(event.ends!) > now);
  const worst = largest(alerts, (event) => event.level ?? 1);
  if (worst && (worst.level ?? 1) >= 2) {
    stories.push(
      about(
        worst,
        "No Brasil",
        `${LEVEL_NAMES[worst.level ?? 1]}, segundo o INMET.${alerts.length > 1 ? ` Há ${alerts.length} avisos valendo no país agora.` : ""}`
      )
    );
  }

  const storm = largest(storms, (event) => event.windKmh ?? 0);
  if (storm) {
    const wind = storm.windKmh ? `Ventos de ${storm.windKmh} km/h na última medição, ${ago(storm.time, now)}.` : `Ativo, com registro ${ago(storm.time, now)}.`;
    stories.push(about(storm, storms.length > 1 ? "O ciclone mais forte agora" : "Um ciclone ativo", `${wind} A linha no mapa mostra o caminho dele.`));
  }

  // Uma enchente no Brasil interessa mais do que outra igual longe daqui.
  const flood = largest(floods, (event) => (event.level ?? 1) * 10 + (event.place?.includes("Brasil") ? 5 : 0) + (Date.parse(event.starts ?? event.time) / now));
  if (flood) {
    const others = floods.length - 1;
    stories.push(
      about(
        flood,
        "Enchentes",
        others > 0 ? `E há mais ${count(others, "enchente registrada", "enchentes registradas")} pelo mundo nos últimos dias.` : "É a única registrada nos últimos dias.",
        flood.place ?? "Enchente"
      )
    );
  }

  const volcano = largest(volcanoes, (event) => Date.parse(event.time));
  if (volcano) {
    stories.push(
      about(
        volcano,
        "Vulcões",
        `${volcano.place ? `${volcano.place}. ` : ""}É o registro mais recente da NASA${volcanoes.length > 1 ? `, entre ${volcanoes.length} vulcões em atividade no mapa` : ""}.`
      )
    );
  }

  const used = new Set(stories.map(({ id }) => id));
  const near = events
    .filter((event) => !used.has(event.id) && event.kind !== "alert" && event.kind !== "drought" && recent(event, 7))
    .map((event) => ({ event, km: distanceKm(city, event) }))
    .sort((a, b) => a.km - b.km)[0];
  if (near && near.km <= NEAR_KM) {
    const km = Math.max(10, Math.round(near.km / 10) * 10).toLocaleString("pt-BR");
    stories.push({
      ...about(near.event, `Mais perto de ${city.name}`, `${near.event.place ? `${near.event.place}. ` : ""}A cerca de ${km} km de você.`),
      ...(near.event.kind === "quake" ? {} : { symbol: PIN })
    });
  }

  if (sky?.aurora && sky.aurora.solarStorm >= 2) {
    stories.push({
      id: "aurora",
      kicker: "Tempestade solar",
      title: "Noite de aurora",
      text: "O sol está agitado e a aurora pode aparecer mais longe dos polos do que o normal.",
      color: "#1c8f62",
      symbol: MOON,
      place: { longitude: -60, latitude: 66, zoom: 1.8 }
    });
  }

  const rock = asteroids?.find(({ time }) => Date.parse(time) > now && Date.parse(time) - now < 2 * DAY);
  if (rock) {
    stories.push({
      id: "asteroid",
      kicker: "Pedra do espaço",
      title: `Um asteroide passa ${whenText(Date.parse(rock.time), now)}`,
      text: `Ele passa a ${farText(rock.km)}, ${moonText(rock.km)}. ${sizeText(rock)}. Não vai bater na Terra.`,
      color: "#6a3fd0",
      symbol: ROCK,
      place: "world"
    });
  }

  const moon = moonAt(now);
  const pass = passes?.find(({ ends }) => Date.parse(ends) > now);
  stories.push({
    id: "sky",
    kicker: `No céu de ${city.name}`,
    title: moon.name,
    text:
      pass && forecast
        ? `A Estação Espacial ${passSentence(pass, forecast, now).replace(/^P/, "p")}`
        : `${Math.round(moon.lit * 100)}% iluminada hoje. No mapa, a Estação Espacial agora.`,
    color: "#5b2fb0",
    symbol: MOON,
    place: pass && forecast ? { longitude: city.longitude, latitude: city.latitude, zoom: 3.2 } : "station"
  });
  return stories;
}

function largest<T>(items: T[], value: (item: T) => number): T | undefined {
  return items.reduce<T | undefined>((best, item) => (best === undefined || value(item) > value(best) ? item : best), undefined);
}

const join = (parts: string[]) => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} e ${parts.at(-1)}`);
