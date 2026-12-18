// Intro stinger timeline — the "Explosion" ad stinger (`stinger.html` in Andrew's ad library). The app plays it as a
// pre-rendered video (`components/venue-screen/TvIntroStinger.tsx`, docs/tv-app-smoothness-plan.md D3); the canvas
// renderer that made the video lives in `scripts/stinger-video/stingerFrame.ts`. Pure and DOM-free so the timing
// rules are unit-testable (tests/venue-screen-intro-stinger-contract.test.ts).
//
// Standing rule (Andrew, 2026-10-26): "IT'S GAME TIME." never shows before T_TAG (2.15 s).

/** Logo starts its spring arrival. */
export const T_IN = 0.18;
/** First full-size moment: shockwave, flash, coin + spark burst. */
export const T_HIT = 0.3;
/** Diagonal shine sweep across the logo. */
export const T_SHINE = 1.15;
/** Tagline starts — never earlier (Andrew, 2026-10-26). */
export const T_TAG = 2.15;
/** Exit begins: logo pushes toward camera and fades. */
export const T_OUT = 3.4;
/** Logo and tagline fully gone. */
export const T_END = 3.95;
/**
 * Web-only exit: instead of the ad's fade to navy, the navy stage fades away over the live
 * screen underneath, finishing here. The overlay unmounts at this point.
 */
export const T_REVEAL_END = 4.3;

/** Skip the stinger when the video hasn't fired `playing` this long after mount (fail open, D7). */
export const STINGER_START_TIMEOUT_MS = 1_500;
/** Hard stop, counted from the video's `playing`: the overlay unmounts by now no matter what (fail open). */
export const STINGER_HARD_STOP_MS = 4_400;
/** A skipped or failed stinger fades its navy cover away this fast. */
export const STINGER_SKIP_FADE_MS = 300;
/**
 * No-JS fail-safe: the server-rendered navy cover fades itself out by CSS this long after first paint (tailwind
 * `animate-stinger-cover-failsafe`), so a TV whose scripts never run still shows the screen. Its clock starts before
 * hydration, so it alone can't promise not to cut a late intro: TvIntroStinger switches it off once the compositor exit
 * is scheduled, and skips an intro whose `playing` comes after this fade has begun (CR1.2).
 */
export const STINGER_COVER_FAILSAFE_MS = 6_000;
/** CSS form of `stageAlpha`'s easeInOut cubic, for the compositor-run exit fade (T_OUT → T_REVEAL_END). */
export const STINGER_EXIT_EASING = "cubic-bezier(0.65, 0, 0.35, 1)";
/** prefers-reduced-motion: the static logo shows this long, then the cover fades over STINGER_REDUCED_FADE_MS. */
export const STINGER_REDUCED_HOLD_MS = 1_200;
export const STINGER_REDUCED_FADE_MS = 400;

export const STINGER_SEED = 20261026;

export const TAG_A = "IT’S";
export const TAG_B = "GAME TIME.";

export const clamp = (x: number, a = 0, b = 1): number => Math.max(a, Math.min(b, x));
export const prog = (t: number, a: number, b: number): number => clamp((t - a) / (b - a));
export const easeOut = (p: number): number => 1 - Math.pow(1 - p, 3);
export const easeIn = (p: number): number => p * p * p;
export const easeInOut = (p: number): number =>
  p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

/** Damped spring for the logo's arrival (0 → 1 with overshoot). */
export const spring = (tau: number): number =>
  tau <= 0 ? 0 : 1 - Math.exp(-7.5 * tau) * Math.cos(13.5 * tau);

/** Seeded RNG copied verbatim from stinger.html (mulberry32-style). */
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

/** 0 → 1 over the exit (T_OUT → T_END). */
export const exitProgress = (t: number): number => prog(t, T_OUT, T_END);

/** Tagline opacity at time t. Zero for every t < T_TAG. */
export const taglineAlpha = (t: number): number => {
  if (t < T_TAG) return 0;
  return easeOut(prog(t, T_TAG, T_TAG + 0.55)) * (1 - easeIn(exitProgress(t)));
};

/** Opacity of the navy stage (and its bloom/rays/vignette): 1 until T_OUT, then fades to reveal the screen. */
export const stageAlpha = (t: number): number => 1 - easeInOut(prog(t, T_OUT, T_REVEAL_END));

/** Whether `intro=0` (dashboard thumbnail only) asks to skip the stinger. */
export const isIntroDisabled = (value: string | string[] | undefined): boolean => {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "0";
};

/** Whether `intro=skip` (the TV app after Reload, a venue change or a restart; D4) asks to skip the stinger. */
export const isIntroSkipped = (value: string | string[] | undefined): boolean => {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "skip";
};

/** The dashboard thumbnail's screen URL: same screen, no intro stinger. The Expand view never uses this. */
export const withIntroDisabled = (url: string): string =>
  url ? `${url}${url.includes("?") ? "&" : "?"}intro=0` : url;
