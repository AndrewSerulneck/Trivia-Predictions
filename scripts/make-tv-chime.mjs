// Synthesizes the TV logo reveal chimes (our own sound, no licence). docs/tv-logo-reveal-plan.md, L2.
// Usage: node scripts/make-tv-chime.mjs <out-dir>   → chime-1..3 as .wav and .m4a (afconvert, macOS)
import { execFileSync } from "node:child_process";
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

if (!process.argv[2]) throw new Error("usage: make-tv-chime.mjs <out-dir>");
const outDir = resolve(process.argv[2]);
mkdirSync(outDir, { recursive: true });
const RATE = 44100;
const SECONDS = 1.15;
const PEAK = 0.34; // The old explosion peaked at 0.91.

// note: at (s), hz, gain, attack (s), decay (s), partials [ratio, gain, decay multiplier]
const BELL = [[1, 1, 1], [2, 0.35, 0.7], [3.01, 0.14, 0.45], [4.2, 0.05, 0.25]];
const WOOD = [[1, 1, 1], [3.93, 0.12, 0.22]];
const COIN = [[1, 1, 1], [2.76, 0.2, 0.4], [5.4, 0.05, 0.18]];
const CHIMES = [
  [
    { at: 0, hz: 659.26, gain: 1, attack: 0.018, decay: 0.3, partials: BELL },
    { at: 0.02, hz: 987.77, gain: 0.5, attack: 0.03, decay: 0.34, partials: BELL },
  ],
  [
    { at: 0, hz: 392, gain: 0.9, attack: 0.012, decay: 0.24, partials: WOOD },
    { at: 0.08, hz: 587.33, gain: 0.85, attack: 0.012, decay: 0.26, partials: WOOD },
    { at: 0.16, hz: 783.99, gain: 0.9, attack: 0.012, decay: 0.3, partials: WOOD },
  ],
  [
    { at: 0, hz: 783.99, gain: 0.7, attack: 0.008, decay: 0.12, partials: COIN },
    { at: 0.1, hz: 1174.66, gain: 0.8, attack: 0.01, decay: 0.28, partials: COIN },
  ],
];

const render = (notes) => {
  const out = new Float64Array(Math.round(RATE * SECONDS));
  for (const n of notes) {
    for (let i = Math.round(n.at * RATE); i < out.length; i++) {
      const t = i / RATE - n.at;
      const rise = t < n.attack ? 0.5 - 0.5 * Math.cos((Math.PI * t) / n.attack) : 1;
      for (const [ratio, gain, hold] of n.partials) {
        out[i] += n.gain * gain * rise * Math.exp(-t / (n.decay * hold)) * Math.sin(2 * Math.PI * n.hz * ratio * t);
      }
    }
  }
  const tail = Math.round(RATE * 0.25);
  for (let i = 0; i < tail; i++) out[out.length - 1 - i] *= i / tail;
  const peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  return out.map((v) => (v / peak) * PEAK);
};

const wav = (samples) => {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + samples.length * 2, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(RATE, 24);
  b.writeUInt32LE(RATE * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => b.writeInt16LE(Math.round(v * 32767), 44 + i * 2));
  return b;
};

CHIMES.forEach((notes, i) => {
  const base = join(outDir, `chime-${i + 1}`);
  writeFileSync(`${base}.wav`, wav(render(notes)));
  execFileSync("afconvert", ["-f", "m4af", "-d", "aac", "-b", "96000", `${base}.wav`, `${base}.m4a`]);
  console.log(`chime-${i + 1}.m4a`, statSync(`${base}.m4a`).size);
});
