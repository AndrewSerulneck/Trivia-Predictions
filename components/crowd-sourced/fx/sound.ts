// Crowd Sourced's sounds (docs/crowd-sourced-plan.md Phase 8 step 5, §4). All made here from tones and noise: no recording,
// sample or tune is used. Off until a player asks, and only for as long as the page is open: this is a bar.
import { contextMaker, hiss, makeKit, note, tap, thump, tone, wood, type Kit } from "@/lib/crowdSourced/synth";

export { makeKit, type Kit };

export type SoundId =
  | "takeover" | "question" | "cards" | "join" | "miss" | "tilt" | "pot" | "lights" | "tick" | "turn" | "win" | "lose" | "tie";

export interface SoundCue {
  id: SoundId;
  /** Milliseconds from now. */
  at: number;
  /** How many people joined. */
  level: number;
  over: number;
}

type Maker = (kit: Kit, t: number, level: number, overS: number) => void;

export const SOUNDS: Record<SoundId, Maker> = {
  // Two sides rush in and meet.
  takeover: (kit, t) => {
    hiss(kit, t, 300, 1_800, 0.8, 0.36, 0.12, 0.3);
    thump(kit, t + 0.42, 0.7);
    for (let i = 0; i < 10; i += 1) tap(kit, t + 0.5 + i * 0.09, 900 + (i % 3) * 260, 0.1);
    hiss(kit, t + 1.5, 1_600, 350, 0.8, 0.08, 0.4, 0.2);
  },
  question: (kit, t) => [0, 3].forEach((step, i) => wood(kit, t + i * 0.11, note(step), 0.16)),
  cards: (kit, t) => {
    hiss(kit, t, 500, 1_200, 0.8, 0.1, 0.16, 0.14);
    thump(kit, t + 0.24, 0.3);
  },
  // Feet, then a chord that climbs with how many came.
  join: (kit, t, level, overS) => {
    const feet = Math.min(22, 4 + Math.round(level / 3));
    for (let i = 0; i < feet; i += 1) tap(kit, t + (i / feet) * overS * 0.92, 700 + ((i * 37) % 5) * 160, 0.05 + 0.07 * (i / feet));
    const top = Math.min(7, Math.floor(level / 6));
    [0, 2, 4].forEach((step, i) => wood(kit, t + overS * 0.9 + i * 0.055, note(top + step)));
  },
  // A lamp clicks off and the crowd says "mm-mm".
  miss: (kit, t) => {
    tap(kit, t, 2_400, 0.16);
    tone(kit, t + 0.14, "triangle", 196, 185, 0.03, 0.16, 0.16);
    tone(kit, t + 0.36, "triangle", 165, 147, 0.03, 0.3, 0.16);
  },
  // Old boards giving way.
  tilt: (kit, t) => {
    for (let i = 0; i < 6; i += 1) hiss(kit, t + i * 0.1, 260 - i * 22, 200 - i * 18, 7, 0.02, 0.09, 0.28);
    tone(kit, t, "sine", 120, 62, 0.08, 0.6, 0.3);
  },
  pot: (kit, t, _level, overS) => {
    for (let i = 0; i < 7; i += 1) wood(kit, t + (i / 7) * overS, note(2 + i), 0.12);
    wood(kit, t + overS, note(10), 0.2);
  },
  lights: (kit, t) => {
    tone(kit, t, "sine", 330, 82, 0.05, 1.1, 0.26);
    [0, 0.22, 0.44].forEach((s) => tap(kit, t + s, 2_200, 0.16));
  },
  tick: (kit, t) => tap(kit, t, 1_500, 0.22),
  turn: (kit, t) => [5, 7].forEach((step, i) => wood(kit, t + i * 0.1, note(step), 0.18)),
  win: (kit, t) => {
    [0, 2, 3, 5, 7, 8, 10].forEach((step, i) => wood(kit, t + i * 0.085, note(step), 0.22));
    [5, 7, 8, 10].forEach((step) => tone(kit, t + 0.68, "triangle", note(step), note(step), 0.02, 1.4, 0.1));
    for (let i = 0; i < 40; i += 1) tap(kit, t + 0.7 + i * 0.05, 1_000 + ((i * 53) % 7) * 140, 0.09 * (1 - i / 48));
    thump(kit, t + 0.68, 0.5);
  },
  lose: (kit, t) => {
    [5, 3, 2, 0].forEach((step, i) => wood(kit, t + i * 0.17, note(step), 0.16));
    tone(kit, t + 0.72, "triangle", 110, 110, 0.05, 0.9, 0.12);
  },
  tie: (kit, t) => {
    [0, 3, 5, 3, 5, 8].forEach((step, i) => wood(kit, t + i * 0.1, note(step), 0.2));
    [0, 3].forEach((step) => tone(kit, t + 0.64, "triangle", note(step), note(step), 0.03, 1.2, 0.12));
  },
};

export interface CrowdSound {
  isOn: () => boolean;
  /** Must be called from a tap: browsers allow no sound before one. */
  toggle: () => void;
  play: (cues: readonly SoundCue[]) => void;
  /** Cuts off whatever hasn't sounded yet. */
  hush: () => void;
  /** The page is hidden, or the game is closed. */
  rest: () => void;
  subscribe: (listener: () => void) => () => void;
}

export const createCrowdSound = (): CrowdSound => {
  let on = false;
  let context: AudioContext | null = null;
  let kit: Kit | null = null;
  let noise: AudioBuffer | undefined;
  /** One per play, so that a play can be cut off. */
  let bus: GainNode | null = null;
  const listeners = new Set<() => void>();

  const hush = (): void => {
    if (!bus || !context) return;
    bus.gain.setTargetAtTime(0.0001, context.currentTime, 0.03);
    const old = bus;
    setTimeout(() => old.disconnect(), 400);
    bus = null;
    kit = null;
  };

  const ready = (): Kit | null => {
    if (!context) return null;
    if (!kit) {
      bus = context.createGain();
      bus.gain.value = 0.8;
      bus.connect(context.destination);
      kit = makeKit(context, bus, noise);
      noise = kit.noise;
    }
    return kit;
  };

  const sound: CrowdSound = {
    isOn: () => on,
    toggle: () => {
      on = !on;
      try {
        if (on) {
          const Maker = contextMaker();
          context ??= Maker ? new Maker() : null;
          void context?.resume().catch(() => undefined);
          sound.play([{ id: "question", at: 0, level: 0, over: 0 }]);
        } else {
          hush();
          void context?.suspend().catch(() => undefined);
        }
      } catch {
        context = null;
      }
      listeners.forEach((listener) => listener());
    },
    play: (cues) => {
      if (!on || cues.length === 0) return;
      try {
        if (context && context.state !== "running") void context.resume().catch(() => undefined);
        const playing = ready();
        if (!context || !playing) return;
        for (const cue of cues) SOUNDS[cue.id](playing, context.currentTime + 0.02 + cue.at / 1000, cue.level, cue.over / 1000);
      } catch {
        // A phone that can't make a sound plays on without it.
      }
    },
    hush,
    rest: () => {
      hush();
      void context?.suspend().catch(() => undefined);
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return sound;
};

/** One for the page, so a rematch keeps the player's choice. Opening the page again starts silent. */
export const crowdSound = createCrowdSound();
