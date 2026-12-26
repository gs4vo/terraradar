import { Injectable } from "@nestjs/common";
import { createHash, randomBytes } from "node:crypto";

/** Sem notícias por este tempo, a pessoa fechou o app. */
const GONE = 50_000;
const MOST_SHOWN = 400;
const MOST_KEPT = 5000;
const WAVE_PAUSE = 20_000;
const MOST_WAVES = 10;
const RAIN_LASTS = 60 * 60_000;
const RAIN_NEAR = 0.45;

export interface Person {
  id: string;
  latitude: number;
  longitude: number;
}

export interface RainReport {
  latitude: number;
  longitude: number;
  raining: boolean;
  at: number;
}

interface Presence extends Person {
  seen: number;
  waves: Person[];
  waved: Map<string, number>;
}

const round = (value: number, step: number) => Number((Math.round(value / step) * step).toFixed(2));

/**
 * Quem escolheu aparecer no globo e quem contou se está chovendo. Fica só na memória, sem nome,
 * endereço de internet nem texto livre, e some sozinho.
 */
@Injectable()
export class PeopleService {
  private readonly salt = randomBytes(16);
  private readonly people = new Map<string, Presence>();
  private readonly rain = new Map<string, RainReport>();

  /** Marca a pessoa no globo e entrega os acenos que chegaram para ela. */
  arrive(token: string, latitude: number, longitude: number, now = Date.now()): { you: string; people: Person[]; waves: Person[] } {
    const id = this.publicId(token);
    this.sweep(now);
    const known = this.people.get(id);
    if (!known && this.people.size >= MOST_KEPT) return { you: id, people: this.shown(), waves: [] };
    // Uns 50 km de folga, com um desvio fixo por pessoa: vizinhos não ficam um em cima do outro, nem no lugar exato.
    const drift = (at: number) => (parseInt(id.slice(at, at + 2), 16) / 255 - 0.5) * 0.4;
    this.people.set(id, {
      id,
      latitude: Math.max(-85, Math.min(85, round(latitude, 0.5) + drift(0))),
      longitude: Math.max(-180, Math.min(180, round(longitude, 0.5) + drift(2))),
      seen: now,
      waves: [],
      waved: known?.waved ?? new Map<string, number>()
    });
    return { you: id, people: this.shown(id), waves: known?.waves ?? [] };
  }

  look(now = Date.now()): { people: Person[] } {
    this.sweep(now);
    return { people: this.shown() };
  }

  leave(token: string): void {
    this.people.delete(this.publicId(token));
  }

  /** Só acena quem também aparece, e não várias vezes seguidas para a mesma pessoa. */
  wave(token: string, to: string, now = Date.now()): { sent: boolean } {
    this.sweep(now);
    const from = this.people.get(this.publicId(token));
    const target = this.people.get(to);
    if (!from || !target || from === target || now - (from.waved.get(to) ?? 0) < WAVE_PAUSE || target.waves.length >= MOST_WAVES) return { sent: false };
    from.waved.set(to, now);
    target.waves.push({ id: from.id, latitude: from.latitude, longitude: from.longitude });
    return { sent: true };
  }

  /** Vale a última resposta de cada aparelho. */
  tellRain(token: string, latitude: number, longitude: number, raining: boolean, now = Date.now()): void {
    const id = this.publicId(token);
    this.rain.delete(id);
    if (this.rain.size >= MOST_KEPT) this.rain.delete(this.rain.keys().next().value!);
    this.rain.set(id, { latitude: round(latitude, 0.1), longitude: round(longitude, 0.1), raining, at: now });
  }

  rainNow(now = Date.now()): RainReport[] {
    for (const [id, { at }] of this.rain) if (now - at > RAIN_LASTS) this.rain.delete(id);
    return [...this.rain.values()].slice(-MOST_SHOWN);
  }

  rainNear(latitude: number, longitude: number, now = Date.now()): { yes: number; no: number } {
    const near = this.rainNow(now).filter((report) => Math.hypot(report.latitude - latitude, report.longitude - longitude) <= RAIN_NEAR);
    return { yes: near.filter(({ raining }) => raining).length, no: near.filter(({ raining }) => !raining).length };
  }

  /** O código que os outros veem não revela o segredo que fica no aparelho. */
  private publicId(token: string): string {
    return createHash("sha256").update(this.salt).update(token).digest("hex").slice(0, 16);
  }

  private shown(except?: string): Person[] {
    return [...this.people.values()]
      .filter(({ id }) => id !== except)
      .slice(-MOST_SHOWN)
      .map(({ id, latitude, longitude }) => ({ id, latitude, longitude }));
  }

  private sweep(now: number): void {
    for (const [id, { seen }] of this.people) if (now - seen > GONE) this.people.delete(id);
  }
}
