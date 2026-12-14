// Crowd Sourced's four sounds on the bar's TV (docs/crowd-sourced-tv-display-plan.md Phase 6, D10). Made here from
// tones and noise with the game's own synthesizer: no recording, sample or tune, and nothing borrowed from a TV show
// (parent plan §4). Nothing to download. Each is under 2 s. A TV whose browser won't make sound without a tap plays
// silently for the rest of the page's life: it never asks for a tap.
import { contextMaker, hiss, makeKit, note, thump, tone, wood, type Kit } from "@/lib/crowdSourced/synth";
import type { TvCsCue, TvCsSoundId } from "@/lib/venueScreenCrowdSourcedSound";

type Maker = (kit: Kit, t: number) => void;

export const TV_SOUNDS: Record<TvCsSoundId, Maker> = {
  // A soft whoosh as the answer lands, and a warm note under it.
  hit: (kit, t) => {
    hiss(kit, t, 380, 2_400, 0.9, 0.14, 0.26, 0.22);
    wood(kit, t + 0.16, note(9), 0.16);
  },
  // A low, muted thud.
  miss: (kit, t) => {
    thump(kit, t, 0.55);
    tone(kit, t + 0.01, "triangle", 98, 82, 0.01, 0.28, 0.08);
  },
  // A tone that climbs as the other team takes their one shot.
  swing: (kit, t) => {
    tone(kit, t, "triangle", 196, 588, 0.7, 0.35, 0.14);
    tone(kit, t, "sine", 392, 1_176, 0.7, 0.35, 0.06);
    wood(kit, t + 0.72, note(12), 0.16);
  },
  // A short fanfare.
  win: (kit, t) => {
    [0, 2, 4, 5].forEach((step, i) => wood(kit, t + i * 0.1, note(step + 5), 0.2));
    [5, 7, 9].forEach((step) => tone(kit, t + 0.42, "triangle", note(step), note(step), 0.02, 1.2, 0.09));
    thump(kit, t + 0.42, 0.45);
  },
};

/** Longest a sound may run, in seconds (plan §5). */
export const TV_SOUND_MAX_S = 2;

export interface TvSound {
  play: (cues: readonly TvCsCue[]) => void;
}

/** A sound that didn't start this soon after it was asked for is dropped, never played late. */
const LATE_MS = 300;

export const createTvSound = (): TvSound => {
  let silent = false;
  let context: AudioContext | null = null;
  let kit: Kit | null = null;

  const schedule = (cues: readonly TvCsCue[], lateMs: number): void => {
    if (!context) return;
    if (!kit) {
      const bus = context.createGain();
      bus.gain.value = 0.8;
      bus.connect(context.destination);
      kit = makeKit(context, bus);
    }
    for (const cue of cues) {
      const at = cue.at - lateMs;
      if (at < 0 && cue.at > 0) continue;
      TV_SOUNDS[cue.id](kit, context.currentTime + 0.02 + Math.max(0, at) / 1000);
    }
  };

  return {
    play: (cues) => {
      if (silent || cues.length === 0) return;
      try {
        if (!context) {
          const AudioContextMaker = contextMaker();
          if (!AudioContextMaker) {
            silent = true;
            return;
          }
          context = new AudioContextMaker();
        }
        if (context.state === "running") {
          schedule(cues, 0);
          return;
        }
        // Not running: the browser wants a tap first. One try; if it doesn't start at once, the TV stays silent.
        const askedAt = Date.now();
        const live = context;
        live.resume().then(
          () => {
            const lateMs = Date.now() - askedAt;
            if (live.state === "running" && lateMs <= LATE_MS) schedule(cues, lateMs);
            else silent = true;
          },
          () => {
            silent = true;
          },
        );
        window.setTimeout(() => {
          if (live.state !== "running") silent = true;
        }, LATE_MS);
      } catch {
        silent = true;
      }
    },
  };
};

/** One per page. */
export const tvSound = createTvSound();
