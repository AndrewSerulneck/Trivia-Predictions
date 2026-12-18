"use client";

import { useEffect, useRef } from "react";
import { useReducedMotionAfterHydration } from "@/components/venue-screen/fx/useReducedMotionAfterHydration";
import { readTvPerfFlags, tvPerfMark } from "@/lib/tvPerf";
import {
  STINGER_EXIT_EASING,
  STINGER_HARD_STOP_MS,
  STINGER_REDUCED_FADE_MS,
  STINGER_REDUCED_HOLD_MS,
  STINGER_SKIP_FADE_MS,
  STINGER_START_TIMEOUT_MS,
  T_OUT,
  T_REVEAL_END,
  T_TAG,
} from "@/components/venue-screen/stingerTimeline";
import { SCREEN_COLORS } from "@/lib/venueScreenBrand";

/* ------------------------------------------------------------------ *
 * <TvIntroStinger />
 * The "Explosion" ad stinger (logo bursts in with coins, "IT'S GAME TIME."), played over the venue display when it
 * opens, then the navy cover fades away to reveal the live screen underneath (~4.3 s).
 *
 * It's a pre-rendered video (docs/tv-app-smoothness-plan.md D3): the TV's video decoder plays it off the main thread,
 * so hydration and the first poll can't freeze it. The video ends on opaque navy; the reveal is a compositor-run
 * opacity fade of the whole cover, keyed to the video's clock when it starts playing. The sound is in the video.
 * The canvas renderer that made the file lives in scripts/stinger-video/stingerFrame.ts.
 *
 * Fail open (D7): no `playing` within STINGER_START_TIMEOUT_MS, or a media error → a STINGER_SKIP_FADE_MS fade, done.
 * A hard stop unmounts it STINGER_HARD_STOP_MS after `playing` whatever happens. If scripts never run, the cover fades
 * itself by CSS (`animate-stinger-cover-failsafe`, timed from first paint, before hydration); once the video plays and
 * the compositor exit is scheduled, that exit is the failsafe and the CSS one is switched off, so a slow load can't cut
 * a running intro. An intro that would start after the CSS fade has begun is skipped (CR1.2). The screen and its poll
 * loop run underneath throughout.
 * ------------------------------------------------------------------ */

/** New file name for any new cut: `/brand/web/*` is immutable-cached. */
export const STINGER_VIDEO_SRC = "/brand/web/htc-stinger-v1.mp4";
/** prefers-reduced-motion shows this still logo instead of the video. */
export const STINGER_LOGO_SRC = "/brand/web/htc-logo-1254.webp";
/** Transparent 1×1 poster: Android WebViews (Fire OS, Vega) otherwise paint a grey play-button poster before frame 1. */
const BLANK_POSTER = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

const prefersReducedMotion = (): boolean =>
  typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const TvIntroStinger = ({ onDone }: { onDone: () => void }) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const onDoneRef = useRef(onDone);
  // False on the server and while hydrating (matches the server HTML), then the real preference.
  const reduced = useReducedMotionAfterHydration();

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const root = rootRef.current;
    const video = videoRef.current;
    let finished = false;
    let started = false;
    let fading = false;
    let exit: Animation | null = null;
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));
    tvPerfMark("intro mounted");

    const finish = () => {
      if (finished) return;
      finished = true;
      const quality = video && typeof video.getVideoPlaybackQuality === "function" ? video.getVideoPlaybackQuality() : null;
      tvPerfMark(
        quality ? `intro done, dropped ${quality.droppedVideoFrames}/${quality.totalVideoFrames} frames` : "intro done",
      );
      try {
        video?.pause();
      } catch {
        // Nothing to stop.
      }
      onDoneRef.current();
    };

    // Skip / fail: fade the navy cover away from wherever it is, then unmount.
    const fadeOut = (why: string, ms = STINGER_SKIP_FADE_MS) => {
      if (finished || fading) return;
      fading = true;
      tvPerfMark(`intro skipped (${why})`);
      if (root) {
        const from = window.getComputedStyle(root).opacity;
        exit?.cancel();
        root.style.opacity = from;
        void root.offsetWidth;
        root.style.transition = `opacity ${ms}ms ease-out`;
        root.style.opacity = "0";
      }
      later(finish, ms + 20);
    };

    if (prefersReducedMotion() || !video || !root) {
      // Reduced motion: the still logo (rendered once `reduced` is true), then a short fade. No video download.
      if (video) {
        video.removeAttribute("src");
        video.load();
      }
      later(() => fadeOut("reduced motion", STINGER_REDUCED_FADE_MS), STINGER_REDUCED_HOLD_MS);
      return () => timers.forEach((id) => window.clearTimeout(id));
    }

    // The CSS failsafe's clock started at first paint, before hydration: once its fade has begun, an intro started now
    // would vanish mid-logo with its sound still playing. Skip it instead (CR1.2).
    const failsafeBegun = () => {
      const style = window.getComputedStyle(root);
      return style.visibility === "hidden" || Number(style.opacity) < 1;
    };

    const onPlaying = () => {
      if (started || finished || fading) return;
      if (failsafeBegun()) {
        video.pause();
        fadeOut("late start");
        return;
      }
      started = true;
      later(finish, STINGER_HARD_STOP_MS);
      const at = video.currentTime;
      tvPerfMark(`intro start, video ${video.videoWidth}x${video.videoHeight}${video.muted ? ", muted" : ""}`);
      later(() => tvPerfMark("intro tagline"), Math.max(0, (T_TAG - at) * 1000));
      // The reveal: the cover's opacity follows stageAlpha (T_OUT → T_REVEAL_END) on the compositor, timed from the
      // video's clock now. A later stall doesn't hold it back (fail open).
      const delay = T_OUT * 1000;
      const duration = (T_REVEAL_END - T_OUT) * 1000;
      if (typeof root.animate === "function") {
        exit = root.animate([{ opacity: 1 }, { opacity: 0 }], {
          delay,
          duration,
          easing: STINGER_EXIT_EASING,
          fill: "forwards",
        });
        exit.currentTime = at * 1000;
        exit.onfinish = finish;
        // The compositor-run exit (fill: forwards) is the failsafe from here; it runs even if the main thread stalls.
        // Without WAAPI (below) the CSS failsafe stays on.
        root.style.animation = "none";
      } else {
        later(() => {
          root.style.transition = `opacity ${duration}ms ${STINGER_EXIT_EASING}`;
          root.style.opacity = "0";
          later(finish, duration);
        }, Math.max(0, delay - at * 1000));
      }
    };
    const onEnded = () => {
      if (!exit) finish();
    };
    const onError = () => fadeOut("video error");
    const onStalled = () => {
      if (!started) fadeOut("video stalled");
    };
    video.addEventListener("playing", onPlaying);
    video.addEventListener("ended", onEnded);
    video.addEventListener("error", onError);
    video.addEventListener("stalled", onStalled);
    later(() => {
      if (!started) fadeOut("no start");
    }, STINGER_START_TIMEOUT_MS);

    // Sound is best-effort (D6): try with sound, and if the browser refuses, play muted. Never block, never prompt.
    // `?tvsound=0` (Phase 1) plays it muted from the start, to tell sound problems from picture ones.
    const play = async () => {
      video.muted = !readTvPerfFlags().sound;
      try {
        await video.play();
        return;
      } catch (err) {
        // A broken file isn't an autoplay refusal: the `error` event or the start timeout ends it.
        if (finished || fading || (err instanceof DOMException && err.name === "NotSupportedError")) return;
      }
      if (video.muted) {
        fadeOut("play refused");
        return;
      }
      tvPerfMark("intro sound blocked, muted");
      video.muted = true;
      try {
        await video.play();
      } catch {
        fadeOut("play refused");
      }
    };
    if (failsafeBegun()) fadeOut("late start");
    else void play();

    return () => {
      finished = true;
      timers.forEach((id) => window.clearTimeout(id));
      video.removeEventListener("playing", onPlaying);
      video.removeEventListener("ended", onEnded);
      video.removeEventListener("error", onError);
      video.removeEventListener("stalled", onStalled);
      try {
        video.pause();
      } catch {
        // Nothing to stop.
      }
    };
  }, []);

  // Server-rendered navy cover with the video inside, so the download starts while the HTML is parsed and the live
  // screen never flashes first. If scripts never run, the cover fades itself by CSS at STINGER_COVER_FAILSAFE_MS.
  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      data-testid="tv-intro-stinger"
      className="pointer-events-none fixed inset-0 animate-stinger-cover-failsafe"
      style={{ zIndex: 80, background: SCREEN_COLORS.canvas }}
    >
      <video
        ref={videoRef}
        src={STINGER_VIDEO_SRC}
        poster={BLANK_POSTER}
        preload="auto"
        playsInline
        disablePictureInPicture
        disableRemotePlayback
        className="absolute inset-0 block h-full w-full object-cover motion-reduce:hidden portrait:object-contain"
      />
      {reduced ? (
        <img
          src={STINGER_LOGO_SRC}
          alt=""
          className="absolute left-1/2 top-[44%] h-[64vmin] w-[64vmin] -translate-x-1/2 -translate-y-1/2 object-contain"
        />
      ) : null}
    </div>
  );
};
