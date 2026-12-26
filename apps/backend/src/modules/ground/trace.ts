/** O tremor de uma estação nos últimos minutos, com poucos pontos por segundo e sem a parte que só deriva devagar. */
export interface Chunk {
  at: number;
  values: number[];
}

export const RATE = 10;
const KEEP = 5 * 60_000;
/** Constante do filtro: balanços mais lentos que uns 10 segundos saem do traço. */
const SLOW = 10;

export class Trace {
  private chunks: Chunk[] = [];
  private average?: number;
  private nextAt = 0;

  add(at: number, rate: number, samples: number[]): void {
    const end = at + (samples.length / rate) * 1000;
    // Um bloco repetido, inteiro ou quase.
    if (at < this.nextAt - 500 || rate < RATE) return;
    // Depois de um buraco no sinal, o filtro começa de novo.
    if (this.average === undefined || at > this.nextAt + 2000) this.average = samples.reduce((sum, value) => sum + value, 0) / samples.length;
    const step = rate / RATE;
    const values: number[] = [];
    for (let i = 0; Math.round((i + 1) * step) <= samples.length; i++) {
      const slice = samples.slice(Math.round(i * step), Math.round((i + 1) * step));
      const value = slice.reduce((sum, sample) => sum + sample, 0) / slice.length;
      this.average += (value - this.average) / (SLOW * RATE);
      values.push(Math.round(value - this.average));
    }
    this.nextAt = end;
    this.chunks.push({ at, values });
    this.chunks = this.chunks.filter((chunk) => chunk.at > end - KEEP);
  }

  get lastAt(): number {
    return this.nextAt;
  }

  since(time: number): Chunk[] {
    return this.chunks.filter(({ at }) => at > time);
  }

  /** Quantas vezes o último meio minuto balançou em relação ao normal desta mesma estação. */
  level(): number {
    const all = this.chunks.flatMap(({ values }) => values);
    const window = 10 * RATE;
    if (all.length < 6 * window) return 1;
    const strength: number[] = [];
    for (let i = 0; i + window <= all.length; i += window) strength.push(Math.sqrt(all.slice(i, i + window).reduce((sum, value) => sum + value * value, 0) / window));
    const usual = [...strength].sort((a, b) => a - b)[Math.floor(strength.length / 2)]!;
    return usual === 0 ? 1 : Number((Math.max(...strength.slice(-3)) / usual).toFixed(1));
  }
}
