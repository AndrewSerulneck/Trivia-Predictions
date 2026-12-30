// The logo reveal's timeline, "Spotlight" (docs/tv-logo-reveal-plan.md L8, L10). The same numbers as the website's
// components/venue-screen/logoRevealTimeline.ts; tests/tv-vega-reveal.test.ts fails if either side drifts. No React
// Native imports: tests run this file.

/** The reveal itself, from the first movement. The cover never lifts before this. */
export const REVEAL_MIN_MS = 2_500;
/** The cover's fade to the screen underneath. */
export const REVEAL_FADE_MS = 350;
/** The chime rings as the star glints. */
export const REVEAL_CHIME_AT_MS = 1_680;
/** The cover lifts this long after the page finished loading, if the page never says it's ready (L7). */
export const REVEAL_PAGE_GRACE_MS = 4_000;
/** The cover lifts by now whatever happens (L7). */
export const REVEAL_MAX_MS = 15_000;
/** While the finished logo waits for the page, the glow breathes between 1 and `low` (L6). */
export const REVEAL_HOLD_GLOW = { low: 0.45, periodMs: 2_600 } as const;
/** Pictures not on screen this long after the app appeared: no reveal, plain navy until the page is ready. */
export const REVEAL_START_TIMEOUT_MS = 2_500;

/** Nesting: glow | logo > (logo picture, band > bright, glint). */
export const REVEAL_STAGE = { width: 1920, height: 1080 } as const;
export const REVEAL_BOXES = {
  glow: { width: 1500, height: 1500, x: 0, y: 0 },
  logo: { width: 760, height: 760, x: 0, y: 0 },
  band: { width: 200, height: 1300, x: 0, y: 0 },
  bright: { width: 760, height: 760, x: 0, y: 0 },
  glint: { width: 280, height: 280, x: 11, y: -265 },
} as const;

export type RevealLayer = keyof typeof REVEAL_BOXES;
/** `at` is 0–1 of the track's eased progress; `x` is stage pixels, `rotate` degrees. */
export type RevealStop = { at: number; opacity?: number; scale?: number; x?: number; rotate?: number };
export type RevealTrack = {
  layer: RevealLayer;
  startMs: number;
  endMs: number;
  /** Cubic bezier over the whole track; the stops between are linear. */
  easing: readonly [number, number, number, number];
  stops: readonly RevealStop[];
};

const EASE_OUT = [0, 0, 0.58, 1] as const;
const EASE_IN_OUT = [0.42, 0, 0.58, 1] as const;
const SETTLE = [0.16, 0.8, 0.3, 1] as const;
const SWEEP = [0.4, 0, 0.2, 1] as const;
const TILT = 18;

export const REVEAL_TRACKS: readonly RevealTrack[] = [
  { layer: "glow", startMs: 0, endMs: 700, easing: EASE_OUT, stops: [{ at: 0, opacity: 0 }, { at: 1, opacity: 1 }] },
  { layer: "logo", startMs: 150, endMs: 850, easing: EASE_OUT, stops: [{ at: 0, opacity: 0 }, { at: 1, opacity: 1 }] },
  { layer: "logo", startMs: 150, endMs: 1_400, easing: SETTLE, stops: [{ at: 0, scale: 0.94 }, { at: 1, scale: 1 }] },
  // The window slides across while the bright logo inside slides back by the same amount, so the logo stays put.
  {
    layer: "band", startMs: 950, endMs: 1_650, easing: SWEEP,
    stops: [{ at: 0, x: -640, rotate: TILT }, { at: 1, x: 640, rotate: TILT }],
  },
  {
    layer: "bright", startMs: 950, endMs: 1_650, easing: SWEEP,
    stops: [{ at: 0, x: 640, rotate: -TILT }, { at: 1, x: -640, rotate: -TILT }],
  },
  {
    layer: "glint", startMs: 1_500, endMs: 2_150, easing: EASE_IN_OUT,
    stops: [
      { at: 0, opacity: 0, scale: 0.1, rotate: -25 },
      { at: 0.35, opacity: 1, scale: 1, rotate: 5 },
      { at: 1, opacity: 0, scale: 0.1, rotate: 35 },
    ],
  },
];

/** A curve for `Animated`'s `interpolate`: reveal ms in, the layer's value out. */
export type RevealCurve = { inputRange: number[]; outputRange: number[] };

/** Straight lines this short can't be told from the real curve. */
const SAMPLE_MS = 20;

const curveAt = (s: number, a: number, b: number): number => 3 * (1 - s) ** 2 * s * a + 3 * (1 - s) * s * s * b + s ** 3;

/** CSS `cubic-bezier(x1, y1, x2, y2)`. */
export const revealEase = ([x1, y1, x2, y2]: RevealTrack["easing"], progress: number): number => {
  if (progress <= 0) return 0;
  if (progress >= 1) return 1;
  // x(s) only ever rises, so halving always converges.
  let low = 0;
  let high = 1;
  for (let round = 0; round < 24; round += 1) {
    const middle = (low + high) / 2;
    if (curveAt(middle, x1, x2) > progress) high = middle;
    else low = middle;
  }
  return curveAt((low + high) / 2, y1, y2);
};

/**
 * One movement of one layer. Easing functions can't run on the UI thread's side of `Animated`, so it's sampled into short
 * straight lines, all read off one clock: a late frame moves every layer together, and the light can't slip off the logo.
 */
export const revealCurve = (layer: RevealLayer, key: "opacity" | "scale" | "x" | "rotate"): RevealCurve => {
  const track = REVEAL_TRACKS.find((candidate) => candidate.layer === layer && candidate.stops[0][key] !== undefined);
  if (!track) throw new Error(`No ${key} track for ${layer}`);
  const { startMs, endMs, easing, stops } = track;
  const steps = Math.ceil((endMs - startMs) / SAMPLE_MS);
  const inputRange: number[] = [];
  const outputRange: number[] = [];
  for (let step = 0; step <= steps; step += 1) {
    const eased = revealEase(easing, step / steps);
    const next = Math.max(1, stops.findIndex((stop) => stop.at >= eased));
    const from = stops[next - 1];
    const to = stops[next];
    const part = (eased - from.at) / (to.at - from.at);
    inputRange.push(startMs + ((endMs - startMs) * step) / steps);
    outputRange.push((from[key] ?? 0) + ((to[key] ?? 0) - (from[key] ?? 0)) * part);
  }
  return { inputRange, outputRange };
};

/** The slow breathing glow over one period (0-1): 1 → low → 1. */
export const holdGlowCurve = (): RevealCurve => {
  const steps = 40;
  const inputRange = Array.from({ length: steps + 1 }, (_, step) => step / steps);
  const depth = 1 - REVEAL_HOLD_GLOW.low;
  return { inputRange, outputRange: inputRange.map((turn) => 1 - (depth * (1 - Math.cos(2 * Math.PI * turn))) / 2) };
};
