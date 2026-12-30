import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type Chime, prepareChime } from "./chime";
import { RevealGate, type RevealPhase, type RevealPress } from "./revealGate";
import { REVEAL_CHIME_AT_MS, REVEAL_FADE_MS, REVEAL_MIN_MS } from "./revealTimeline";
import { stopTimer, type Timer } from "./timer";

// Ties the reveal's rules (revealGate.ts) to its picture (LogoReveal.tsx) and chime; the twin of RevealCover.kt. The
// shell reports what happens; the cover puts itself up and takes itself down, on its own clock.

/** `appearance` changes each time the app appears or leaves: a new one is a fresh cover, never one caught mid-fade. */
type View = { phase: RevealPhase; appearance: number };

/** The fade ends by this clock, not by the animation's own end, which may never be reported. */
const FADE_MARGIN_MS = 34;

// React Native has it, but its types don't say so.
declare const performance: { now: () => number };

/** Never the wall clock: a stick sets its time just after it starts, and a jump back would hold the cover up. */
const clock = (): number => performance.now();

export const useRevealCover = () => {
  const gate = useState(() => {
    const created = new RevealGate();
    created.appear(clock());
    return created;
  })[0];
  const [view, setView] = useState<View>({ phase: "up", appearance: 1 });
  const parts = useRef({
    appearance: 1,
    liftTimer: undefined as Timer,
    goneTimer: undefined as Timer,
    chimeTimer: undefined as Timer,
    chime: null as Chime | null,
    rang: false,
  }).current;

  const publish = useCallback(() => setView({ phase: gate.phase, appearance: parts.appearance }), [gate, parts]);

  /** Drops a chime that hasn't rung; one that is ringing rings out, unless the app left the screen. */
  const cancelChime = useCallback(() => {
    stopTimer(parts.chimeTimer);
    if (!parts.rang) parts.chime?.release();
  }, [parts]);

  const stopAll = useCallback(() => {
    stopTimer(parts.liftTimer);
    stopTimer(parts.goneTimer);
    stopTimer(parts.chimeTimer);
    parts.chime?.release();
    parts.chime = null;
    parts.rang = false;
  }, [parts]);

  /** Asks the rules again after every event. */
  const schedule = useCallback(() => {
    stopTimer(parts.liftTimer);
    const at = gate.liftAtMs();
    if (at === null) return;
    parts.liftTimer = setTimeout(() => {
      if (!gate.lift(clock())) {
        // The timer ran a moment early.
        schedule();
        return;
      }
      cancelChime();
      publish();
      parts.goneTimer = setTimeout(() => {
        gate.gone();
        publish();
      }, REVEAL_FADE_MS + FADE_MARGIN_MS);
    }, Math.max(0, at - clock()));
  }, [cancelChime, gate, parts, publish]);

  useEffect(() => {
    parts.chime = prepareChime();
    schedule();
    return stopAll;
  }, [parts, schedule, stopAll]);

  const actions = useMemo(() => {
    const told = (change: () => void) => {
      change();
      schedule();
    };
    return {
      /** The app is on screen again (L1). */
      appear: () => {
        stopAll();
        parts.appearance += 1;
        parts.chime = prepareChime();
        told(() => gate.appear(clock()));
        publish();
      },
      /** The app left the screen: plain navy, so the old screen never flashes on return. */
      park: () => {
        stopAll();
        parts.appearance += 1;
        gate.park();
        publish();
      },
      /** The first movement. */
      playing: () => {
        told(() => gate.started(clock(), REVEAL_MIN_MS));
        parts.chimeTimer = setTimeout(() => {
          parts.rang = true;
          parts.chime?.ring();
        }, REVEAL_CHIME_AT_MS);
      },
      /** Its pictures can't be shown: plain navy, only until the page is ready. */
      unusable: () => told(() => gate.started(clock(), 0)),
      pageLoading: () => told(() => gate.pageLoading()),
      pageFinished: () => told(() => gate.pageFinished(clock())),
      pageReady: () => told(() => gate.pageReady()),
      offline: (wanted: boolean) => told(() => gate.offline(wanted)),
      press: (isBack: boolean): RevealPress => {
        const result = gate.press(isBack);
        if (result === "end-reveal") schedule();
        return result;
      },
    };
  }, [gate, parts, publish, schedule, stopAll]);

  return { ...view, actions };
};
