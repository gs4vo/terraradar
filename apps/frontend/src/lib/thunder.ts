let context: AudioContext | undefined;
let noise: AudioBuffer | undefined;

/** Precisa vir de um toque: sem isso o navegador não deixa tocar. */
export function wakeThunder(): void {
  context ??= new AudioContext();
  void context.resume();
}

/** Um trovão feito na hora: chiado grave que cresce rápido e some devagar. `loudness` de 0 a 1. */
export function thunder(loudness: number): void {
  if (!context || context.state !== "running") return;
  if (!noise) {
    noise = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
    const samples = noise.getChannelData(0);
    let last = 0;
    for (let i = 0; i < samples.length; i++) {
      last = (last + 0.03 * (Math.random() * 2 - 1)) / 1.03;
      samples[i] = last * 6;
    }
  }
  const now = context.currentTime;
  const source = context.createBufferSource();
  source.buffer = noise;
  source.playbackRate.value = 0.7 + Math.random() * 0.5;
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(200 + 700 * loudness, now);
  filter.frequency.exponentialRampToValueAtTime(70, now + 3);
  const volume = context.createGain();
  volume.gain.setValueAtTime(0.0001, now);
  volume.gain.exponentialRampToValueAtTime(0.15 + 0.6 * loudness, now + 0.06 + 0.3 * (1 - loudness));
  volume.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);
  source.connect(filter).connect(volume).connect(context.destination);
  source.start(now);
  source.stop(now + 3.5);
}
