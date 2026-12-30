// The TV logo reveal, "Spotlight" (docs/tv-logo-reveal-plan.md L8, L10): a glow comes up, the logo settles in, one band
// of light crosses it, and a star glints on the top coin with the chime. One timeline for three players: the web
// (TvLogoReveal.tsx), the Fire OS app and the Vega app. Pure data, pinned by tests/venue-screen-intro-stinger-contract.test.ts.
//
// Rule (L5): only position, scale, rotation and opacity move, on at most four pictures. No blur, video or canvas.

/** `/brand/web/*` is cached forever: a new cut gets a new file name (scripts/make-tv-reveal-art.mjs, make-tv-chime.mjs). */
export const REVEAL_ART = {
  logo: "/brand/web/htc-reveal-logo-v1.webp",
  bright: "/brand/web/htc-reveal-bright-v1.webp",
  glow: "/brand/web/htc-reveal-glow-v1.webp",
  glint: "/brand/web/htc-reveal-glint-v1.webp",
} as const;
export const REVEAL_CHIME_SRC = "/brand/web/htc-reveal-chime-v1.m4a";

/** The reveal itself, from the first movement. The cover never lifts before this. */
export const REVEAL_MIN_MS = 2_500;
/** The cover's fade to the screen underneath. */
export const REVEAL_FADE_MS = 350;
/** The chime rings as the star glints. */
export const REVEAL_CHIME_AT_MS = 1_680;
/** Apps only (L7): the cover lifts this long after the page finished loading, if the page never says it's ready. */
export const REVEAL_PAGE_GRACE_MS = 4_000;
/** Apps only (L7): the cover lifts by now whatever happens. */
export const REVEAL_MAX_MS = 15_000;
/** Apps only (L6): while the finished logo waits for the page, the glow breathes between 1 and `low`. */
export const REVEAL_HOLD_GLOW = { low: 0.45, periodMs: 2_600 } as const;
/** Animations turned off on the device: the still logo shows this long, then the cover fades over REVEAL_STILL_FADE_MS. */
export const REVEAL_STILL_MS = 1_200;
export const REVEAL_STILL_FADE_MS = 400;

/** Web only: pictures not ready this long after mount → no reveal. */
export const REVEAL_START_TIMEOUT_MS = 2_500;
/** Web only: a skipped reveal's cover fades this fast. */
export const REVEAL_SKIP_FADE_MS = 300;
/** Web only: the cover is unmounted this long after the first movement, whatever the browser's animations did. */
export const REVEAL_HARD_STOP_MS = 3_500;
/**
 * Web only: if scripts never run, the server-rendered cover fades itself by CSS this long after first paint (tailwind
 * `animate-reveal-cover-failsafe`). That clock starts before hydration, so TvLogoReveal switches it off once the real
 * exit is scheduled, and skips a reveal that would start after this fade has begun.
 */
export const REVEAL_COVER_FAILSAFE_MS = 6_000;

/**
 * Layout on a 1920×1080 stage. Everything is centred on the screen except the glint, which sits on the logo's top coin
 * (`x`, `y` from the logo's centre). `band` is a clipping window; `bright` is the brighter logo seen through it.
 * Nesting: glow | logo > (logo picture, band > bright, glint), so the logo's scale and opacity carry the last three.
 */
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

/** Stage pixels as `vmin`: the 1080-high stage always fits the shorter side of the screen. */
export const revealLength = (px: number): string => `${Number(((px / REVEAL_STAGE.height) * 100).toFixed(4))}vmin`;

/**
 * A stop as CSS. Order matters: a layer moves, then turns, except `bright`, which must undo the band's turn before its
 * move (rotate first). Swap either and the logo swims inside the light.
 */
export const revealStyle = (layer: RevealLayer, stop: RevealStop): { opacity?: number; transform?: string } => {
  const move = stop.x === undefined ? null : `translateX(${revealLength(stop.x)})`;
  const turn = stop.rotate === undefined ? null : `rotate(${stop.rotate}deg)`;
  const size = stop.scale === undefined ? null : `scale(${stop.scale})`;
  const transform = (layer === "bright" ? [turn, move, size] : [move, turn, size]).filter(Boolean).join(" ");
  return { ...(stop.opacity === undefined ? null : { opacity: stop.opacity }), ...(transform ? { transform } : null) };
};

/** How a layer looks before the first movement: the first stop of each of its tracks. */
export const revealStartStyle = (layer: RevealLayer): { opacity?: number; transform?: string } =>
  Object.assign({}, ...REVEAL_TRACKS.filter((track) => track.layer === layer).map((track) => revealStyle(layer, track.stops[0])));
