// Small pure helpers shared by the venue display's effects.

/** Default seed for effect bursts, so every TV draws the same one. */
export const FX_SEED = 20261026;

const clamp = (x: number, a = 0, b = 1): number => Math.max(a, Math.min(b, x));

/** How far `t` is from `a` to `b`, 0 to 1. */
export const prog = (t: number, a: number, b: number): number => clamp((t - a) / (b - a));

export const easeOut = (p: number): number => 1 - Math.pow(1 - p, 3);

/** Seeded random numbers in [0, 1) (mulberry32-style). */
export const rng = (seed: number): (() => number) => {
  let s = seed;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
};
