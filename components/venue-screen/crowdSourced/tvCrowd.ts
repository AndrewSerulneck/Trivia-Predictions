// The crowd of 100 on the TV's stage (docs/crowd-sourced-tv-display-plan.md Phase 4). Pure and a function of time: one
// spotlight an answer, and a found answer's share of the crowd runs into its light. A frame only says where everyone is;
// drawing is `drawTvCrowd`. Sizes are design pixels of the stage.

import { seededRandom } from "@/lib/crowdSourced/random";
import type { TeamId } from "@/lib/crowdSourced/types";

export const TV_STAGE = { w: 940, h: 610 } as const;
/** Where the found groups' feet are, and where the spotlights land. */
export const GROUP_FLOOR = 330;
const POOL = { top: 452, gap: 38, rows: 4, scale: 2.5, scaleStep: 0.25, pad: 24 } as const;
const PEOPLE = 100;
/** A person's size in a group, and the room across one takes before scaling. */
export const GROUP_SCALE = 2.3;
const PITCH_X = 8.2;
const PITCH_Y = 5.6;
const HOP_ARC = 26;

export type TvTint = TeamId | "lit" | "crowd";
export type TvPose = "stand" | "shrug" | "up";

export interface TvGroup {
  slot: number;
  count: number;
  tint: TeamId | "lit";
}

export interface TvCrowdScene {
  slots: number;
  groups: TvGroup[];
  /** Each spotlight's strength, 0 to 1. */
  levels: number[];
}

export interface TvFigure {
  x: number;
  y: number;
  scale: number;
  tint: TvTint;
  /** Which of the tint's three shades. */
  shade: number;
  pose: TvPose;
}

interface Body {
  home: { x: number; y: number; scale: number; shade: number };
  to: { x: number; y: number; scale: number; tint: TvTint; shade: number };
  from: { x: number; y: number; scale: number };
  start: number;
  over: number;
  cheerUntil: number;
  /** -1: standing with the rest. */
  slot: number;
  phase: number;
}

export const slotX = (slot: number, slots: number): number => ((slot + 0.5) * TV_STAGE.w) / Math.max(1, slots);

/** How many people stand side by side in a group: fewer when the spotlights are close. */
export const groupColumns = (slots: number): number => {
  const room = TV_STAGE.w / Math.max(1, slots) - 8;
  return Math.min(7, Math.max(4, Math.floor(room / (PITCH_X * GROUP_SCALE))));
};

const pool = (): Body[] => {
  const random = seededRandom(7);
  const per = Math.ceil(PEOPLE / POOL.rows);
  return Array.from({ length: PEOPLE }, (_, i) => {
    const row = Math.floor(i / per);
    const x = POOL.pad + (((i % per) + 0.5) * (TV_STAGE.w - 2 * POOL.pad)) / per + (random() - 0.5) * 10 + (row % 2 ? 7 : -7);
    const y = POOL.top + row * POOL.gap + (random() - 0.5) * 6;
    const scale = POOL.scale + row * POOL.scaleStep;
    const shade = Math.floor(random() * 3);
    return {
      home: { x, y, scale, shade },
      to: { x, y, scale, tint: "crowd", shade },
      from: { x, y, scale },
      start: 0,
      over: 0,
      cheerUntil: 0,
      slot: -1,
      phase: random() * 6.28,
    };
  });
};

const progress = (b: Body, t: number): number => (b.over <= 0 ? 1 : Math.min(1, Math.max(0, (t - b.start) / b.over)));
const ease = (k: number): number => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

const where = (b: Body, t: number): { x: number; y: number; scale: number } => {
  const k = progress(b, t);
  if (k >= 1) return b.to;
  const e = ease(k);
  return { x: mix(b.from.x, b.to.x, e), y: mix(b.from.y, b.to.y, e) - Math.sin(Math.PI * k) * HOP_ARC, scale: mix(b.from.scale, b.to.scale, e) };
};

export interface TvCrowd {
  /** Moves everyone to the scene: running when `animate`, else straight there. */
  set: (scene: TvCrowdScene, t: number, animate: boolean) => void;
  /** Those not in a group shrug. */
  shrug: (t: number) => void;
  busy: (t: number) => boolean;
  figures: (t: number, bob: boolean) => TvFigure[];
}

const SHRUG_MS = 900;
const CHEER_MS = 650;

export const createTvCrowd = (): TvCrowd => {
  const bodies = pool();
  let groups: TvGroup[] = [];
  let shrugUntil = 0;
  let columns = 7;

  const send = (b: Body, to: Body["to"], t: number, delay: number, over: number): void => {
    b.from = where(b, t);
    b.to = to;
    b.start = t + delay;
    b.over = over;
  };

  const goHome = (slot: number, t: number, animate: boolean): void => {
    bodies
      .filter((b) => b.slot === slot)
      .forEach((b, j) => {
        b.slot = -1;
        b.cheerUntil = 0;
        send(b, { ...b.home, tint: "crowd" }, t, animate ? j * 20 : 0, animate ? 700 : 0);
      });
  };

  const join = (group: TvGroup, slots: number, t: number, animate: boolean): void => {
    const sx = slotX(group.slot, slots);
    const free = bodies
      .filter((b) => b.slot < 0)
      .sort((a, z) => Math.abs(a.to.x - sx) - Math.abs(z.to.x - sx))
      .slice(0, group.count);
    free.forEach((b, j) => {
      const row = Math.floor(j / columns);
      const col = j % columns;
      const to = {
        x: sx + (col - (columns - 1) / 2) * PITCH_X * GROUP_SCALE + (row % 2) * (PITCH_X / 2) * GROUP_SCALE,
        y: GROUP_FLOOR - row * PITCH_Y * GROUP_SCALE,
        scale: GROUP_SCALE - row * 0.05,
        tint: group.tint as TvTint,
        shade: Math.min(row, 2),
      };
      b.slot = group.slot;
      const over = animate ? 650 + (j % 5) * 70 : 0;
      send(b, to, t, animate ? j * 16 : 0, over);
      b.cheerUntil = animate ? b.start + over + CHEER_MS : 0;
    });
  };

  return {
    set: (scene, t, animate) => {
      const nextColumns = groupColumns(scene.slots);
      const same = (g: TvGroup): boolean => nextColumns === columns && groups.some((h) => h.slot === g.slot && h.count === g.count && h.tint === g.tint);
      const kept = scene.groups.filter(same);
      for (const g of groups) if (!kept.some((k) => k.slot === g.slot)) goHome(g.slot, t, animate);
      columns = nextColumns;
      for (const g of scene.groups) if (!kept.includes(g)) join(g, scene.slots, t, animate);
      groups = scene.groups;
    },
    shrug: (t) => {
      shrugUntil = t + SHRUG_MS;
    },
    busy: (t) => t < shrugUntil || bodies.some((b) => t < b.start + b.over || t < b.cheerUntil),
    figures: (t, bob) =>
      bodies.map((b) => {
        const k = progress(b, t);
        const at = where(b, t);
        const idle = k >= 1 && b.slot < 0;
        const shrugging = idle && t < shrugUntil;
        const arrived = k >= 1 && b.cheerUntil > t;
        return {
          x: at.x,
          y: at.y + (bob && k >= 1 ? Math.sin(t / 650 + b.phase) * 0.8 : 0) - (shrugging ? Math.abs(Math.sin((shrugUntil - t) / 90)) * 3 : 0),
          scale: at.scale,
          tint: k >= 0.5 || b.slot < 0 ? b.to.tint : "crowd",
          shade: b.to.shade,
          pose: shrugging ? "shrug" : arrived ? "up" : "stand",
        };
      }),
  };
};
