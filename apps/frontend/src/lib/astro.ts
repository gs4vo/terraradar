import { sunAt } from "../world/night";
import { EARTH_KM, Place } from "./sphere";

const RAD = Math.PI / 180;

/** Onde olhar: azimute a partir do norte, no sentido do leste, e altura acima do horizonte, em graus. */
export interface Direction {
  azimuth: number;
  altitude: number;
}

/** Vetor com x para o leste, y para o norte e z para cima. */
export type Vector = [number, number, number];

const turn = (degrees: number) => ((degrees % 360) + 360) % 360;

export const toVector = ({ azimuth, altitude }: Direction): Vector => [
  Math.sin(azimuth * RAD) * Math.cos(altitude * RAD),
  Math.cos(azimuth * RAD) * Math.cos(altitude * RAD),
  Math.sin(altitude * RAD)
];
export const toDirection = ([x, y, z]: Vector): Direction => ({ azimuth: turn(Math.atan2(x, y) / RAD), altitude: Math.asin(Math.max(-1, Math.min(1, z / Math.hypot(x, y, z)))) / RAD });

/** `hour` é o ângulo que o astro já andou depois do ponto mais alto. Tudo em radianos. */
function seen(latitude: number, declination: number, hour: number): Direction {
  const lat = latitude * RAD;
  return toDirection([
    -Math.cos(declination) * Math.sin(hour),
    Math.sin(declination) * Math.cos(lat) - Math.cos(declination) * Math.cos(hour) * Math.sin(lat),
    Math.sin(declination) * Math.sin(lat) + Math.cos(declination) * Math.cos(hour) * Math.cos(lat)
  ]);
}

const daysAt = (time: number) => time / 86_400_000 + 2440587.5 - 2451545;
/** Quanto a Terra já girou em relação às estrelas, em Greenwich. */
const siderealTime = (time: number) => (18.697374558 + 24.06570982441908 * daysAt(time)) * 15 * RAD;

export function sunDirection({ latitude, longitude }: Place, time: number): Direction {
  const { declination, noon } = sunAt(time);
  return seen(latitude, declination, longitude * RAD - noon);
}

/** Uma estrela, pela ascensão reta em horas e pela declinação em graus. */
export function starDirection({ latitude, longitude }: Place, time: number, ascension: number, declination: number): Direction {
  return seen(latitude, declination * RAD, siderealTime(time) + (longitude - ascension * 15) * RAD);
}

/** Fórmula curta do Astronomical Almanac, com erro de uns 0,3 grau: menos que o tamanho da própria lua no céu. */
export function moonDirection({ latitude, longitude }: Place, time: number): Direction {
  const t = daysAt(time) / 36_525;
  const wave = (size: number, start: number, speed: number) => size * Math.sin((start + speed * t) * RAD);
  const along =
    (218.32 + 481267.881 * t + wave(6.29, 135, 477198.87) - wave(1.27, 259.3, -413335.36) + wave(0.66, 235.7, 890534.22) + wave(0.21, 269.9, 954397.74) - wave(0.19, 357.5, 35999.05) - wave(0.11, 186.5, 966404.03)) * RAD;
  const above = (wave(5.13, 93.3, 483202.02) + wave(0.28, 228.2, 960400.89) - wave(0.28, 318.3, 6003.15) - wave(0.17, 217.6, -407332.21)) * RAD;
  const tilt = 23.439 * RAD;
  const declination = Math.asin(Math.sin(above) * Math.cos(tilt) + Math.cos(above) * Math.sin(tilt) * Math.sin(along));
  const ascension = Math.atan2(Math.cos(above) * Math.sin(along) * Math.cos(tilt) - Math.sin(above) * Math.sin(tilt), Math.cos(above) * Math.cos(along));
  const direction = seen(latitude, declination, siderealTime(time) + longitude * RAD - ascension);
  // A lua é perto o bastante para parecer quase um grau mais baixa do que seria vista do centro da Terra.
  return { ...direction, altitude: direction.altitude - 0.95 * Math.cos(direction.altitude * RAD) };
}

/** Para onde olhar para ver algo que está em cima de outro ponto da Terra, como a Estação Espacial. */
export function overheadDirection(from: Place, target: Place & { altitudeKm: number }): Direction {
  const point = ({ latitude, longitude }: Place, radius: number): Vector => [
    radius * Math.cos(latitude * RAD) * Math.cos(longitude * RAD),
    radius * Math.cos(latitude * RAD) * Math.sin(longitude * RAD),
    radius * Math.sin(latitude * RAD)
  ];
  const [a, b] = [point(from, EARTH_KM), point(target, EARTH_KM + target.altitudeKm)];
  const d: Vector = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [lat, lon] = [from.latitude * RAD, from.longitude * RAD];
  return toDirection([
    -Math.sin(lon) * d[0] + Math.cos(lon) * d[1],
    -Math.sin(lat) * Math.cos(lon) * d[0] - Math.sin(lat) * Math.sin(lon) * d[1] + Math.cos(lat) * d[2],
    Math.cos(lat) * Math.cos(lon) * d[0] + Math.cos(lat) * Math.sin(lon) * d[1] + Math.sin(lat) * d[2]
  ]);
}

/** Para onde a tela está virada: direita, cima e o rumo de quem olha através dela. */
export interface View {
  right: Vector;
  up: Vector;
  look: Vector;
}

/** Olhando para um lado, com a cabeça reta. */
export function viewTo(direction: Direction): View {
  const look = toVector(direction);
  const right: Vector = [Math.cos(direction.azimuth * RAD), -Math.sin(direction.azimuth * RAD), 0];
  const up: Vector = [right[1] * look[2] - right[2] * look[1], right[2] * look[0] - right[0] * look[2], right[0] * look[1] - right[1] * look[0]];
  return { right, up, look };
}

/** Os três ângulos do sensor do aparelho viram a vista através da tela. `screen` é o giro da tela, em graus. */
export function viewFrom(alpha: number, beta: number, gamma: number, screen: number): View {
  const [a, b, c, s] = [alpha * RAD, beta * RAD, gamma * RAD, screen * RAD];
  const [ca, sa, cb, sb, cg, sg] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)];
  const x: Vector = [ca * cg - sa * sb * sg, sa * cg + ca * sb * sg, -cb * sg];
  const y: Vector = [-sa * cb, ca * cb, sb];
  const mix = (p: number, q: number): Vector => [x[0] * p + y[0] * q, x[1] * p + y[1] * q, x[2] * p + y[2] * q];
  return { right: mix(Math.cos(s), -Math.sin(s)), up: mix(Math.sin(s), Math.cos(s)), look: [-(ca * sg + sa * sb * cg), -(sa * sg - ca * sb * cg), -(cb * cg)] };
}

const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Onde um ponto do céu cai na tela, em múltiplos da distância focal a partir do centro. `ahead` negativo é atrás de quem olha. */
export const project = (view: View, target: Vector) => {
  const ahead = dot(view.look, target);
  return { x: dot(view.right, target) / Math.max(0.02, Math.abs(ahead)), y: -dot(view.up, target) / Math.max(0.02, Math.abs(ahead)), ahead };
};

const COMPASS = ["norte", "nordeste", "leste", "sudeste", "sul", "sudoeste", "oeste", "noroeste"];
export const compassName = (azimuth: number) => COMPASS[Math.round(turn(azimuth) / 45) % 8]!;
