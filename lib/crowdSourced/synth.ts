// Crowd Sourced's synthesizer: sounds made from tones and noise, with no recording, sample or tune (docs/crowd-sourced-plan.md
// §4). Shared by the phones' sounds (the game's fx `sound.ts`) and the bar's TV (`tvSound.ts`), so neither loads the other.
import { seededRandom } from "@/lib/crowdSourced/random";

export interface Kit {
  context: BaseAudioContext;
  out: AudioNode;
  noise: AudioBuffer;
}

const NOISE_S = 1;

export const tone = (kit: Kit, t: number, type: OscillatorType, from: number, to: number, attack: number, decay: number, peak: number): void => {
  const osc = kit.context.createOscillator();
  const gain = kit.context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  osc.connect(gain).connect(kit.out);
  osc.start(t);
  osc.stop(t + attack + decay + 0.05);
};

export const hiss = (kit: Kit, t: number, from: number, to: number, q: number, attack: number, decay: number, peak: number): void => {
  const source = kit.context.createBufferSource();
  source.buffer = kit.noise;
  source.loop = true;
  const band = kit.context.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = q;
  band.frequency.setValueAtTime(from, t);
  if (to !== from) band.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
  const gain = kit.context.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  source.connect(band).connect(gain).connect(kit.out);
  source.start(t, (t * 0.37) % 0.5);
  source.stop(t + attack + decay + 0.05);
};

/** A wooden bar, struck softly. */
export const wood = (kit: Kit, t: number, f: number, peak = 0.22): void => {
  tone(kit, t, "sine", f, f, 0.004, 0.42, peak);
  tone(kit, t, "sine", f * 3.93, f * 3.93, 0.002, 0.07, peak * 0.3);
};
export const tap = (kit: Kit, t: number, f: number, peak: number): void => hiss(kit, t, f, f, 2.2, 0.002, 0.045, peak);
export const thump = (kit: Kit, t: number, peak: number): void => tone(kit, t, "sine", 150, 48, 0.005, 0.24, peak);

/** A five-note scale: any of these sound well together. */
export const note = (step: number): number => 220 * 2 ** ((12 * Math.floor(step / 5) + [0, 2, 4, 7, 9][((step % 5) + 5) % 5]) / 12);

const makeNoise = (context: BaseAudioContext): AudioBuffer => {
  const noise = context.createBuffer(1, Math.ceil(context.sampleRate * NOISE_S), context.sampleRate);
  const samples = noise.getChannelData(0);
  const random = seededRandom(100);
  for (let i = 0; i < samples.length; i += 1) samples[i] = random() * 2 - 1;
  return noise;
};

export const makeKit = (context: BaseAudioContext, out: AudioNode, noise = makeNoise(context)): Kit => ({ context, out, noise });

export type AudioContextMaker = new () => AudioContext;

export const contextMaker = (): AudioContextMaker | null =>
  typeof window === "undefined" ? null : window.AudioContext ?? (window as { webkitAudioContext?: AudioContextMaker }).webkitAudioContext ?? null;
