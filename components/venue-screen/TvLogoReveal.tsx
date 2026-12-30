"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import {
  REVEAL_ART,
  REVEAL_BOXES,
  REVEAL_CHIME_AT_MS,
  REVEAL_CHIME_SRC,
  REVEAL_FADE_MS,
  REVEAL_HARD_STOP_MS,
  REVEAL_MIN_MS,
  REVEAL_SKIP_FADE_MS,
  REVEAL_START_TIMEOUT_MS,
  REVEAL_STILL_FADE_MS,
  REVEAL_STILL_MS,
  REVEAL_TRACKS,
  revealLength,
  revealStartStyle,
  revealStyle,
  type RevealLayer,
} from "@/components/venue-screen/logoRevealTimeline";
import { readTvPerfFlags, tvPerfMark } from "@/lib/tvPerf";
import { SCREEN_COLORS } from "@/lib/venueScreenBrand";

/* ------------------------------------------------------------------ *
 * <TvLogoReveal />
 * The web version of the TV logo reveal (docs/tv-logo-reveal-plan.md Phase 2): browser Display URL, dashboard Expand and
 * TV app versions without a built-in one. A server-rendered navy cover holds four small pictures, so they download while
 * the HTML is parsed and the live screen never flashes first. Once all four have decoded, every movement and the final
 * fade are handed to the browser's compositor in one go; a busy main thread can't make them stutter.
 *
 * It plays whole or not at all: pictures missing or late (REVEAL_START_TIMEOUT_MS) → the cover fades away. Once started,
 * a hard stop unmounts it whatever happens. If scripts never run, the cover fades itself by CSS. The screen and its poll
 * loop run underneath throughout.
 * ------------------------------------------------------------------ */

/** A chime that hasn't begun this long after its cue is dropped, so it never rings over the live screen. */
const CHIME_LATE_MS = 400;

const prefersReducedMotion = (): boolean =>
  typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Centred on the parent, by margins: `transform` belongs to the animation. */
const layerStyle = (layer: RevealLayer): CSSProperties => {
  const { width, height, x, y } = REVEAL_BOXES[layer];
  return {
    position: "absolute",
    left: "50%",
    top: "50%",
    width: revealLength(width),
    height: revealLength(height),
    marginLeft: revealLength(x - width / 2),
    marginTop: revealLength(y - height / 2),
    maxWidth: "none",
    willChange: "transform, opacity",
    ...revealStartStyle(layer),
  };
};

const LAYER_STYLES: Record<RevealLayer, CSSProperties> = {
  glow: layerStyle("glow"),
  logo: layerStyle("logo"),
  band: { ...layerStyle("band"), overflow: "hidden" },
  bright: layerStyle("bright"),
  glint: layerStyle("glint"),
};

export const TvLogoReveal = ({ onDone }: { onDone: () => void }) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    let finished = false;
    let started = false;
    let fading = false;
    let startedAt = 0;
    let chime: HTMLAudioElement | null = null;
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));
    const layer = (name: RevealLayer) => root.querySelector<HTMLElement>(`[data-reveal="${name}"]`);
    tvPerfMark("intro mounted");

    const finish = () => {
      if (finished) return;
      finished = true;
      tvPerfMark("intro done");
      onDoneRef.current();
    };

    // Skip: fade the cover away from wherever it is, then unmount.
    const fadeOut = (why: string, ms = REVEAL_SKIP_FADE_MS) => {
      if (finished || started || fading) return;
      fading = true;
      tvPerfMark(`intro skipped (${why})`);
      const from = window.getComputedStyle(root).opacity;
      root.style.animation = "none";
      root.style.opacity = from;
      void root.offsetWidth;
      root.style.transition = `opacity ${ms}ms ease-out`;
      root.style.opacity = "0";
      later(finish, ms + 20);
    };

    // The CSS failsafe's clock started at first paint, before hydration: a reveal started once its fade has begun would
    // vanish mid-logo.
    const failsafeBegun = () => {
      const style = window.getComputedStyle(root);
      return style.visibility === "hidden" || Number(style.opacity) < 1;
    };

    // Best-effort: never blocks, never prompts, and dropped if it can't start on time.
    const ring = () => {
      // A stalled main thread runs the cue late: by then the logo may be gone.
      if (!chime || performance.now() - startedAt > REVEAL_CHIME_AT_MS + CHIME_LATE_MS) return;
      const sound = chime;
      later(() => {
        if (sound.currentTime === 0) sound.pause();
      }, CHIME_LATE_MS);
      sound.play().then(
        () => tvPerfMark("intro chime"),
        () => tvPerfMark("intro sound blocked"),
      );
    };

    const start = () => {
      if (started || finished || fading) return;
      if (failsafeBegun()) {
        fadeOut("late start");
        return;
      }
      started = true;
      startedAt = performance.now();
      later(finish, REVEAL_HARD_STOP_MS);
      for (const { layer: name, startMs, endMs, easing, stops } of REVEAL_TRACKS) {
        layer(name)?.animate(
          stops.map((stop) => ({ offset: stop.at, ...revealStyle(name, stop) })),
          { delay: startMs, duration: endMs - startMs, easing: `cubic-bezier(${easing.join(", ")})`, fill: "both" },
        );
      }
      const exit = root.animate([{ opacity: 1 }, { opacity: 0 }], {
        delay: REVEAL_MIN_MS,
        duration: REVEAL_FADE_MS,
        fill: "forwards",
      });
      exit.onfinish = finish;
      // The exit above is the failsafe from here; it runs even if the main thread stalls.
      root.style.animation = "none";
      later(ring, REVEAL_CHIME_AT_MS);
      tvPerfMark("intro start");
    };

    if (prefersReducedMotion()) {
      // The still logo, silent, then a short fade.
      const logo = layer("logo");
      if (logo) {
        logo.style.opacity = "1";
        logo.style.transform = "none";
      }
      later(() => fadeOut("reduced motion", REVEAL_STILL_FADE_MS), REVEAL_STILL_MS);
    } else if (typeof root.animate !== "function") {
      fadeOut("no animation support");
    } else if (failsafeBegun()) {
      fadeOut("late start");
    } else {
      if (readTvPerfFlags().sound) {
        chime = new Audio(REVEAL_CHIME_SRC);
        chime.preload = "auto";
      }
      later(() => fadeOut("pictures late"), REVEAL_START_TIMEOUT_MS);
      Promise.all([...root.querySelectorAll("img")].map((image) => image.decode())).then(start, () => fadeOut("picture error"));
    }

    return () => {
      // Unmounted by its own finish: let a sounding chime's tail ring out. Unmounted early, or the sound still not begun
      // (downloading): silence it.
      if (!finished || chime?.currentTime === 0) chime?.pause();
      finished = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      data-testid="tv-logo-reveal"
      className="pointer-events-none fixed inset-0 animate-reveal-cover-failsafe overflow-hidden"
      style={{ zIndex: 80, background: SCREEN_COLORS.canvas }}
    >
      <img data-reveal="glow" src={REVEAL_ART.glow} alt="" fetchPriority="high" style={LAYER_STYLES.glow} />
      <div data-reveal="logo" style={LAYER_STYLES.logo}>
        <img src={REVEAL_ART.logo} alt="" fetchPriority="high" className="absolute inset-0 h-full w-full" />
        <div data-reveal="band" style={LAYER_STYLES.band}>
          <img data-reveal="bright" src={REVEAL_ART.bright} alt="" fetchPriority="high" style={LAYER_STYLES.bright} />
        </div>
        <img data-reveal="glint" src={REVEAL_ART.glint} alt="" fetchPriority="high" style={LAYER_STYLES.glint} />
      </div>
    </div>
  );
};
