// Where the crowd of 100 stands (docs/crowd-sourced-plan.md Phase 8). Pure: the same scene on the same size of stage puts
// everyone in the same place on every phone. `up` is measured from the stage's floor, so a stage that grows or shrinks
// between phases doesn't move anybody's feet.
import { seededRandom } from "@/lib/crowdSourced/random";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import type { TeamId } from "@/lib/crowdSourced/types";

/** Everyone in their rows; wandering about (halftime); or gone over to a team, or half to each. */
export type Crowd = "home" | "mingle" | "split" | TeamId;

export interface Scene {
  /** Names the question, so that a group is never taken for one of the question before. */
  id: string;
  seed: number;
  crowd: Crowd;
  /** In the order they joined the stage. */
  groups: readonly { key: string; points: number }[];
  lean: TeamId | null;
}

/** An answer's place on the stage, in CSS pixels from the top left. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface StageSize {
  w: number;
  h: number;
  boxes: readonly Box[];
  /** There is room for groups to stand above their answers. A short stage lights those people where they stand. */
  roomy: boolean;
  /** Only on the thin strip: how much of its middle the clock takes. The crowd parts around it. */
  gap?: number;
}

export interface Spot {
  x: number;
  up: number;
  scale: number;
  /** Index into the scene's groups, or -1. */
  group: number;
}

export const CROWD = RULES.crowdSize;

/** The stage was drawn for this width; everything scales from it. */
const DESIGN_W = 358;
const PERSON_SCALE = 1.45;
/** A person in a group, at the most: the stage is where they are seen. */
export const GROUP_SCALE = 1.85;
const ROWS = 4;
const PER_ROW = CROWD / ROWS;
/** A person on the stage takes this much room, before scaling. */
const PITCH_X = 8.6;
const PITCH_UP = 10.5;
const PERSON_H = 13;
/** Under a group: its answer and points. */
const LABEL_H = 20;

export const stageScale = (w: number): number => w / DESIGN_W;

/** A number that is the same on every phone for the same words. */
export const seedOf = (text: string): number => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
};

const home = (i: number, w: number): Spot => {
  const k = stageScale(w);
  const row = Math.floor(i / PER_ROW);
  const jitter = ((i * 73) % 7) - 3;
  return {
    x: (14 + ((i % PER_ROW) + (row % 2 ? 0.5 : 0)) * (328 / 24.5) + jitter * 0.5) * k,
    up: (4 + (ROWS - 1 - row) * 17 - jitter * 0.4) * k,
    scale: PERSON_SCALE * k,
    group: -1,
  };
};

/** The strip was drawn at this height, for phones at least this wide. On a narrower one the crowd is smaller: the misses
 * take two lines there, and the people stay clear of them. */
const STRIP_H = 88;
const STRIP_W = 330;

/** Four close rows, half of them on each side of the clock. */
const inStrip = (i: number, { w, h }: StageSize, gap: number): Spot => {
  const k = (h / STRIP_H) * Math.min(1, w / STRIP_W);
  const row = Math.floor(i / PER_ROW);
  const jitter = ((i * 73) % 7) - 3;
  // 0 to 1 is the left side, 1 to 2 the right.
  const at = (2 * ((i % PER_ROW) + (row % 2 ? 0.5 : 0) + 0.3)) / (PER_ROW + 0.1);
  const side = Math.max(0, (w - gap) / 2 - 12);
  return {
    x: at < 1 ? 12 + at * side : (w + gap) / 2 + (at - 1) * side,
    up: (4 + (ROWS - 1 - row) * 10 - jitter * 0.4) * k,
    scale: 1.15 * k,
    group: -1,
  };
};

const mingle = (i: number, scene: Scene, size: StageSize): Spot => {
  const random = seededRandom(scene.seed + i * 7919);
  const k = stageScale(size.w);
  const depth = (Math.floor(i / 10) + random()) / 10;
  return {
    x: 12 * k + ((((i * 3) % 10) + 0.15 + 0.7 * random()) / 10) * (size.w - 24 * k),
    up: 5 * k + depth * Math.max(0, size.h * 0.74 - 5 * k),
    scale: PERSON_SCALE * k * (1.08 - 0.38 * depth),
    group: -1,
  };
};

/** Packed together around `at` (hundredths of the width), `n` of them. */
const packed = (j: number, n: number, at: number, size: StageSize): Spot => {
  const k = stageScale(size.w);
  const perRow = n > CROWD / 2 ? 13 : 11;
  const rows = Math.ceil(n / perRow);
  const row = Math.floor(j / perRow);
  const inRow = row === rows - 1 ? n - row * perRow : perRow;
  const rise = Math.min(13 * k, Math.max(0, size.h - 44 * k) / Math.max(1, rows - 1));
  const jitter = (((j * 73) % 7) - 3) * k;
  const x = (size.w * at) / 100 + ((j % perRow) - (inRow - 1) / 2 + (row % 2 ? 0.25 : -0.25)) * 12.4 * k + jitter * 0.5;
  return { x: Math.min(size.w - 8 * k, Math.max(8 * k, x)), up: 5 * k + row * rise, scale: PERSON_SCALE * k, group: -1 };
};

/** The group above its answer: in as many rows as makes its people largest. */
const standing = (j: number, n: number, group: number, box: Box, size: StageSize): Spot => {
  const room = Math.max(12, box.h - LABEL_H);
  let rows = 1;
  let scale = 0;
  for (let r = 1; r <= 5; r += 1) {
    const s = Math.min((box.w - 8) / (Math.ceil(n / r) * PITCH_X), room / ((r - 1) * PITCH_UP + PERSON_H));
    if (s > scale + 0.01) [rows, scale] = [r, s];
  }
  scale = Math.min(scale, GROUP_SCALE * stageScale(size.w));
  const perRow = Math.ceil(n / rows);
  const row = Math.floor(j / perRow);
  const last = Math.ceil(n / perRow) - 1;
  const inRow = row === last ? n - row * perRow : perRow;
  return {
    x: box.x + box.w / 2 + ((j % perRow) - (inRow - 1) / 2) * PITCH_X * scale,
    up: size.h - (box.y + box.h - LABEL_H) + (last - row) * PITCH_UP * scale + 1,
    scale,
    group,
  };
};

/** Where everybody belongs. `order` says who goes first: a group comes from all over the crowd. */
export const spotsFor = (scene: Scene, size: StageSize, order: readonly number[]): Spot[] => {
  const { crowd, groups } = scene;
  if (crowd === "mingle") return order.map((_, i) => mingle(i, scene, size));
  if (crowd !== "home") {
    const spots: Spot[] = new Array<Spot>(CROWD);
    order.forEach((i, j) => {
      if (crowd !== "split") spots[i] = packed(j, CROWD, crowd === "regulars" ? 34 : 66, size);
      else spots[i] = packed(Math.floor(j / 2), CROWD / 2, j % 2 ? 76 : 24, size);
    });
    return spots;
  }
  const spots = order.map((_, i) => (size.gap === undefined ? home(i, size.w) : inStrip(i, size, size.gap)));
  let next = 0;
  groups.forEach((g, gi) => {
    const box = size.roomy ? size.boxes[gi] : undefined;
    for (let j = 0; j < g.points && next < CROWD; j += 1, next += 1) {
      const who = order[next];
      spots[who] = box ? standing(j, g.points, gi, box, size) : { ...spots[who], group: gi };
    }
  });
  return spots;
};
