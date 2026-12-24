import type { Feature, Polygon, Position } from "geojson";

const RAD = Math.PI / 180;

/** Onde o sol está a pino, em radianos. */
export function sunAt(at: number): { declination: number; noon: number } {
  const day = at / 86_400_000 + 2440587.5 - 2451545;
  const anomaly = (357.529 + 0.98560028 * day) * RAD;
  const longitude = (280.459 + 0.98564736 * day + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD;
  const tilt = 23.439 * RAD;
  const declination = Math.asin(Math.sin(tilt) * Math.sin(longitude));
  const ascension = Math.atan2(Math.cos(tilt) * Math.sin(longitude), Math.cos(longitude));
  const greenwich = (18.697374558 + 24.06570982441908 * day) * 15 * RAD;
  return { declination, noon: ascension - greenwich };
}

/** Metade do planeta que está no escuro neste instante. */
export function nightSide(at = Date.now()): Feature<Polygon> {
  const { declination, noon } = sunAt(at);

  const ring: Position[] = [];
  for (let x = -180; x <= 180; x += 2) {
    ring.push([x, Math.atan(-Math.cos(x * RAD - noon) / Math.tan(declination)) / RAD]);
  }
  const darkPole = declination > 0 ? -90 : 90;
  for (let x = 180; x >= -180; x -= 10) ring.push([x, darkPole]);
  ring.push(ring[0]!);
  return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ring] } };
}

/** Já escureceu neste lugar? Conta até o fim do crepúsculo, com o sol 6 graus abaixo do horizonte. */
export function isNight(latitude: number, longitude: number, at = Date.now()): boolean {
  const { declination, noon } = sunAt(at);
  const height =
    Math.sin(latitude * RAD) * Math.sin(declination) + Math.cos(latitude * RAD) * Math.cos(declination) * Math.cos(longitude * RAD - noon);
  return height < Math.sin(-6 * RAD);
}
