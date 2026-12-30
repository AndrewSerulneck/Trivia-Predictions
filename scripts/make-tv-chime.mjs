// Synthesizes the TV logo reveal's chime (our own sound, no licence). docs/tv-logo-reveal-plan.md, L2 and L11.
// Usage: node scripts/make-tv-chime.mjs <out-dir>   → htc-reveal-chime-<VERSION>.m4a (needs macOS afconvert)
// The file lives in public/brand/web, which is cached forever: raise VERSION for any change.
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

if (!process.argv[2]) throw new Error("usage: make-tv-chime.mjs <out-dir>");
const outDir = resolve(process.argv[2]);
mkdirSync(outDir, { recursive: true });
const VERSION = "v1";
const RATE = 44100;
const SECONDS = 1.15;
const PEAK = 0.34; // The old explosion peaked at 0.91.

// note: at (s), hz, gain, attack (s), decay (s), partials [ratio, gain, decay multiplier]
const WOOD = [[1, 1, 1], [3.93, 0.12, 0.22]];
const NOTES = [
  { at: 0, hz: 392, gain: 0.9, attack: 0.012, decay: 0.24, partials: WOOD },
  { at: 0.08, hz: 587.33, gain: 0.85, attack: 0.012, decay: 0.26, partials: WOOD },
  { at: 0.16, hz: 783.99, gain: 0.9, attack: 0.012, decay: 0.3, partials: WOOD },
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

const base = join(outDir, `htc-reveal-chime-${VERSION}`);
writeFileSync(`${base}.wav`, wav(render(NOTES)));
execFileSync("afconvert", ["-f", "m4af", "-d", "aac", "-b", "96000", `${base}.wav`, `${base}.m4a`]);
rmSync(`${base}.wav`);
console.log("chime", statSync(`${base}.m4a`).size);
