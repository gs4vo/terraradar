/** Um pedaço do registro de um sismógrafo. */
export interface Record512 {
  station: string;
  at: number;
  rate: number;
  samples: number[];
}

const FIRST_DATA = 48;
const STEIM1 = 10;
const STEIM2 = 11;

const signed = (value: number, bits: number) => (value << (32 - bits)) >> (32 - bits);

/** Lê um bloco miniSEED 2 com as compressões Steim, as que as redes abertas usam. Outra coisa devolve undefined. */
export function readRecord(record: Buffer): Record512 | undefined {
  if (record.length < 128) return undefined;
  const station = `${record.toString("latin1", 18, 20).trim()}.${record.toString("latin1", 8, 13).trim()}`;
  const at = Date.UTC(record.readUInt16BE(20), 0, record.readUInt16BE(22), record[24], record[25], record[26], Math.floor(record.readUInt16BE(28) / 10));
  const count = record.readUInt16BE(30);
  const [factor, multiplier] = [record.readInt16BE(32), record.readInt16BE(34)];
  if (factor === 0 || multiplier === 0) return undefined;
  const rate = (factor > 0 ? factor : -1 / factor) * (multiplier > 0 ? multiplier : -1 / multiplier);

  let encoding = 0;
  for (let next = record.readUInt16BE(46), hops = 0; next >= FIRST_DATA && next + 8 <= record.length && hops < 8; next = record.readUInt16BE(next + 2), hops++) {
    if (record.readUInt16BE(next) !== 1000) continue;
    encoding = record[next + 4]!;
    if (record[next + 5] !== 1) return undefined;
  }
  if (encoding !== STEIM1 && encoding !== STEIM2) return undefined;

  const start = record.readUInt16BE(44);
  if (start < FIRST_DATA || start + 64 > record.length) return undefined;
  const steps: number[] = [];
  const split = (word: number, size: number, pieces: number) => {
    for (let i = pieces - 1; i >= 0; i--) steps.push(signed(word >>> (i * size), size));
  };
  for (let frame = start; frame + 64 <= record.length && steps.length < count; frame += 64) {
    const codes = record.readUInt32BE(frame);
    for (let i = frame === start ? 3 : 1; i < 16; i++) {
      const code = (codes >>> (30 - 2 * i)) & 3;
      const word = record.readUInt32BE(frame + 4 * i);
      if (code === 0) continue;
      if (code === 1) split(word, 8, 4);
      else if (encoding === STEIM1) split(word, code === 2 ? 16 : 32, code === 2 ? 2 : 1);
      else {
        const kind = word >>> 30;
        if (code === 2 && kind > 0) split(word, [0, 30, 15, 10][kind]!, kind);
        else if (code === 3 && kind < 3) split(word, [6, 5, 4][kind]!, [5, 6, 7][kind]!);
        else return undefined;
      }
    }
  }
  if (steps.length < count) return undefined;

  // A primeira diferença é em relação ao bloco anterior: o valor inicial vem à parte, e o final serve de conferência.
  const samples = [record.readInt32BE(start + 4)];
  for (let i = 1; i < count; i++) samples.push(samples[i - 1]! + steps[i]!);
  return samples.at(-1) === record.readInt32BE(start + 8) ? { station, at, rate, samples } : undefined;
}
