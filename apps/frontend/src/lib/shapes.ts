import { WorldEvent } from "./types";
import { bearing, degreesBetween, EARTH_KM, Place, Point, travel } from "./sphere";

/** O contorno de um desastre real de agora. */
export interface DisasterShape {
  id: string;
  kind: "storm" | "flood" | "fire";
  title: string;
  place?: string;
  time: string;
  outline: Point[];
  url: string;
}

const RAD = Math.PI / 180;

export function centerOf(outline: Point[]): Place {
  const middle = (axis: 0 | 1) => {
    const values = outline.map((point) => point[axis]);
    return (Math.min(...values) + Math.max(...values)) / 2;
  };
  return { longitude: middle(0), latitude: middle(1) };
}

/** Leva o contorno para outro lugar sem mudar o tamanho: copiar as coordenadas esticaria perto dos polos. */
export function moveOutline(outline: Point[], to: Place): Point[] {
  const from = centerOf(outline);
  return outline.map(([longitude, latitude]) => {
    const point = { longitude, latitude };
    return travel(to, bearing(from, point), degreesBetween(from, point));
  });
}

export function areaKm2(outline: Point[]): number {
  const sum = outline.reduce((total, [x, y], i) => {
    const [nextX, nextY] = outline[(i + 1) % outline.length]!;
    return total + (nextX - x) * RAD * (2 + Math.sin(y * RAD) + Math.sin(nextY * RAD));
  }, 0);
  return Math.abs((sum * EARTH_KM ** 2) / 2);
}

export function contains(outline: Point[], { longitude, latitude }: Place): boolean {
  let inside = false;
  outline.forEach(([x, y], i) => {
    const [previousX, previousY] = outline[(i + outline.length - 1) % outline.length]!;
    if (y > latitude !== previousY > latitude && longitude < ((previousX - x) * (latitude - y)) / (previousY - y) + x) inside = !inside;
  });
  return inside;
}

/** Cidades grandes do Brasil, da mais para a menos populosa. */
const CITIES: Array<[name: string, latitude: number, longitude: number]> = [
  ["São Paulo", -23.55, -46.63], ["Rio de Janeiro", -22.91, -43.2], ["Brasília", -15.79, -47.88], ["Fortaleza", -3.73, -38.53],
  ["Salvador", -12.97, -38.5], ["Belo Horizonte", -19.92, -43.94], ["Manaus", -3.12, -60.02], ["Curitiba", -25.43, -49.27],
  ["Recife", -8.05, -34.88], ["Goiânia", -16.69, -49.26], ["Porto Alegre", -30.03, -51.23], ["Belém", -1.46, -48.49],
  ["Campinas", -22.91, -47.06], ["São Luís", -2.53, -44.3], ["Maceió", -9.67, -35.74], ["Campo Grande", -20.44, -54.65],
  ["Teresina", -5.09, -42.8], ["João Pessoa", -7.12, -34.86], ["São José dos Campos", -23.18, -45.88], ["Natal", -5.79, -35.21],
  ["Ribeirão Preto", -21.18, -47.81], ["Uberlândia", -18.92, -48.28], ["Sorocaba", -23.5, -47.46], ["Cuiabá", -15.6, -56.1],
  ["Aracaju", -10.91, -37.07], ["Feira de Santana", -12.27, -38.97], ["Joinville", -26.3, -48.85], ["Londrina", -23.31, -51.16],
  ["Juiz de Fora", -21.76, -43.35], ["Florianópolis", -27.6, -48.55], ["Porto Velho", -8.76, -63.9], ["Caxias do Sul", -29.17, -51.18],
  ["Macapá", 0.03, -51.07], ["São José do Rio Preto", -20.82, -49.38], ["Santos", -23.96, -46.33], ["Montes Claros", -16.73, -43.86],
  ["Maringá", -23.42, -51.94], ["Boa Vista", 2.82, -60.67], ["Rio Branco", -9.97, -67.81], ["Vitória", -20.32, -40.34],
  ["Cascavel", -24.96, -53.46], ["Petrolina", -9.39, -40.5], ["Palmas", -10.18, -48.33], ["Ponta Grossa", -25.09, -50.16],
  ["Blumenau", -26.92, -49.07], ["Imperatriz", -5.53, -47.49], ["Chapecó", -27.1, -52.62], ["Santa Maria", -29.68, -53.81],
  ["Foz do Iguaçu", -25.55, -54.59], ["Vitória da Conquista", -14.86, -40.84]
];

/** Área em milhares de km². */
const STATES: Array<[name: string, area: number]> = [
  ["do Distrito Federal", 5.8], ["de Sergipe", 21.9], ["de Alagoas", 27.8], ["do Rio de Janeiro", 43.8], ["do Espírito Santo", 46.1],
  ["do Rio Grande do Norte", 52.8], ["de Santa Catarina", 95.7], ["do Ceará", 148.9], ["do Paraná", 199.3], ["de São Paulo", 248.2],
  ["do Rio Grande do Sul", 281.7], ["da Bahia", 564.8], ["de Mato Grosso", 903.2], ["do Pará", 1245.9], ["do Amazonas", 1559.2]
];

export function sizeSentence(km2: number): string {
  const digits = 10 ** Math.max(0, Math.floor(Math.log10(km2)) - 1);
  const area = `${(Math.round(km2 / digits) * digits).toLocaleString("pt-BR")} km²`;
  // Um campo de futebol é menor do que um quilômetro quadrado; a cidade de São Paulo tem 1.521.
  if (km2 < 4000) {
    const times = km2 / 1521;
    return times < 0.8 ? `São ${area}, ${Math.max(1, Math.round(times * 100))}% da cidade de São Paulo.` : `São ${area}, ${times < 1.5 ? "o tamanho da cidade" : `${Math.round(times)} vezes a cidade`} de São Paulo.`;
  }
  const [name, state] = STATES.reduce((best, option) => (Math.abs(Math.log(option[1] / (km2 / 1000))) < Math.abs(Math.log(best[1] / (km2 / 1000))) ? option : best));
  const times = km2 / 1000 / state;
  const size = times > 1.25 ? "mais do que a área" : times < 0.8 ? "quase a área" : "mais ou menos a área";
  return `São ${area}, ${size} ${name}.`;
}

export function coverSentence(outline: Point[], home: { name: string } & Place): string {
  const others = CITIES.filter(([name, latitude, longitude]) => name !== home.name && contains(outline, { latitude, longitude })).map(([name]) => name);
  const names = [...(contains(outline, home) ? [home.name] : []), ...others];
  if (names.length === 0) {
    const beside = degreesBetween(centerOf(outline), home) < 1;
    return beside ? `Aqui, ficaria na região de ${home.name}.` : "Aqui, não cobriria nenhuma cidade grande do Brasil.";
  }
  const shown = names.slice(0, 4);
  const hidden = names.length - shown.length;
  const last = hidden > 0 ? `mais ${hidden} ${hidden === 1 ? "cidade grande" : "cidades grandes"}` : shown.pop()!;
  return `Aqui, cobriria ${shown.length > 0 ? `${shown.join(", ")} e ` : ""}${last}.`;
}

const SAME_DEGREES = { storm: 7, fire: 1, flood: 3 };

/** O contorno de um evento do mapa. As fontes são diferentes: vale o mesmo tipo de desastre no mesmo lugar. */
export function shapeOf(event: WorldEvent, shapes: DisasterShape[]): DisasterShape | undefined {
  const same = shapes.find(({ id }) => id === event.id);
  if (same) return same;
  const [nearest] = shapes
    .filter(({ kind }) => kind === event.kind)
    .map((shape) => ({ shape, far: degreesBetween(centerOf(shape.outline), event) }))
    .sort((a, b) => a.far - b.far);
  return nearest && nearest.far < SAME_DEGREES[nearest.shape.kind] ? nearest.shape : undefined;
}
