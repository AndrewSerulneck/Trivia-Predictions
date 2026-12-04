// How the crowd moves (docs/crowd-sourced-plan.md Phase 8). Pure, and a function of time: what it looks like at a moment
// depends only on the seed, what it was told and when, never on how many frames were drawn on the way there.
import { CROWD, spotsFor, type Scene, type Spot, type StageSize } from "@/components/crowd-sourced/fx/layout";
import { seededRandom, seededShuffle } from "@/lib/crowdSourced/random";

export type Pose = "stand" | "shrug" | "up";
export type Tint = "crowd" | "lit" | "new" | "regulars" | "walk_ins";

export interface Figure {
  x: number;
  up: number;
  scale: number;
  /** Radians, clockwise. */
  turn: number;
  alpha: number;
  pose: Pose;
  tint: Tint;
  /** Which of the crowd's three shades. */
  shade: number;
}

interface Span {
  at: number;
  over: number;
}

/** When things happen, in milliseconds from the start of the moment. Whatever has no time happens at once. */
export interface Beats {
  /** By group: when it starts to run, and how long until the last of it has arrived. */
  joins: Record<string, Span>;
  /** Everybody else who has somewhere new to be. */
  move: Span | null;
  /** They come in from both sides. */
  enter: boolean;
  /** Those not on the stage. */
  shrug: Span | null;
  cheer: (Span & { who: "all" | "latest" }) | null;
  /** One hop each, passing from left to right. */
  hop: Span | null;
  lean: Span | null;
}

export const NO_BEATS: Beats = { joins: {}, move: null, enter: false, shrug: null, cheer: null, hop: null, lean: null };

interface Track {
  from: Spot;
  to: Spot;
  start: number;
  end: number;
}

interface Window {
  from: number;
  until: number;
}

export interface CrowdModel {
  /** Puts everybody where the scene wants them: at once with no beats, otherwise when the beats say. */
  go: (scene: Scene, size: StageSize, beats: Beats | null, t: number, reduced: boolean) => void;
  /** The stage changed shape. Nobody's timing changes. */
  resize: (size: StageSize) => void;
  /** Ends whatever is going on. */
  settle: (t: number) => void;
  busy: (t: number) => boolean;
  /** The same 100 objects every time. */
  at: (t: number, idle: boolean) => readonly Figure[];
}

const LEAN = { regulars: -1, walk_ins: 1 } as const;
/** People brace against a leaning stage by this much (radians), and slide this far. */
const BRACE = 0.1;
const SLIDE = 7;
const HOP_MS = 360;

const clamp = (n: number): number => Math.min(1, Math.max(0, n));
const ease = (p: number): number => (p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2);
const mix = (a: number, b: number, p: number): number => a + (b - a) * p;
const within = (w: Window | null, t: number): boolean => w !== null && t >= w.from && t < w.until;
const windowOf = (span: Span | null, t: number): Window | null => (span ? { from: t + span.at, until: t + span.at + span.over } : null);

const still = (spot: Spot): Track => ({ from: spot, to: spot, start: 0, end: 0 });

export const createCrowd = (): CrowdModel => {
  let scene: Scene | null = null;
  let size: StageSize = { w: 1, h: 1, boxes: [], roomy: false };
  let order: number[] = Array.from({ length: CROWD }, (_, i) => i);
  let tracks: Track[] = [];
  let fade = false;
  /** When each group lit up, in the scene's order. */
  let joinedAt: number[] = [];
  let shrug: Window | null = null;
  let hop: Window | null = null;
  let cheer: (Window & { who: "all" | "latest" }) | null = null;
  let lean = { from: 0, to: 0, start: 0, end: 0 };
  const figures: Figure[] = Array.from({ length: CROWD }, (_, i) => ({
    x: 0, up: 0, scale: 1, turn: 0, alpha: 1, pose: "stand", tint: "crowd", shade: i % 3,
  }));

  const progress = ({ start, end }: { start: number; end: number }, t: number): number => (t >= end ? 1 : clamp((t - start) / (end - start)));
  const leanAt = (t: number): number => mix(lean.from, lean.to, ease(progress(lean, t)));

  const spotAt = (track: Track, t: number): Spot => {
    const p = progress(track, t);
    if (p === 1) return track.to;
    if (fade) return p < 0.5 ? track.from : track.to;
    const e = ease(p);
    return {
      x: mix(track.from.x, track.to.x, e),
      up: mix(track.from.up, track.to.up, e),
      scale: mix(track.from.scale, track.to.scale, e),
      group: track.to.group,
    };
  };

  const model: CrowdModel = {
    go: (next, nextSize, beats, t, reduced) => {
      const before = tracks.map((track) => spotAt(track, t));
      const leaning = leanAt(t);
      if (!scene || scene.seed !== next.seed) order = seededShuffle(Array.from({ length: CROWD }, (_, i) => i), seededRandom(next.seed));
      scene = next;
      size = nextSize;
      fade = reduced;
      const spots = spotsFor(next, size, order);
      joinedAt = next.groups.map((g) => {
        const span = beats?.joins[g.key];
        return span ? t + span.at : -Infinity;
      });
      shrug = windowOf(beats?.shrug ?? null, t);
      hop = windowOf(beats?.hop ?? null, t);
      cheer = beats?.cheer ? { who: beats.cheer.who, from: t + beats.cheer.at, until: t + beats.cheer.at + beats.cheer.over } : null;
      const leanTo = next.lean ? LEAN[next.lean] : 0;
      lean = beats?.lean
        ? { from: leaning, to: leanTo, start: t + beats.lean.at, end: t + beats.lean.at + (reduced ? 0 : beats.lean.over) }
        : { from: leanTo, to: leanTo, start: 0, end: 0 };
      const rank = new Array<number>(CROWD);
      order.forEach((who, place) => (rank[who] = place));
      let first = 0;
      const firstOf = next.groups.map((g) => (first += g.points) - g.points);
      tracks = spots.map((to, i) => {
        const key = to.group >= 0 ? next.groups[to.group].key : null;
        const span = beats ? (key !== null && beats.joins[key]) || beats.move : null;
        const from = beats?.enter && !reduced
          ? { ...to, x: rank[i] % 2 ? size.w + 30 + (i % 7) * 12 : -30 - (i % 7) * 12 }
          : before[i];
        const moved = !from || from.x !== to.x || from.up !== to.up || from.group !== to.group;
        if (!span || !from || !moved) return still(to);
        if (reduced) return { from, to, start: t + span.at, end: t + span.at + Math.min(span.over, 400) };
        // They set off one after another and are all there by the end.
        const place = key !== null ? (rank[i] - firstOf[to.group]) / Math.max(1, next.groups[to.group].points) : (rank[i] % 25) / 25;
        const start = t + span.at + span.over * 0.45 * place;
        return { from, to, start, end: start + span.over * 0.55 };
      });
    },

    resize: (nextSize) => {
      if (!scene) return;
      size = nextSize;
      const spots = spotsFor(scene, size, order);
      tracks = tracks.map((track, i) => ({ ...track, to: spots[i] }));
    },

    settle: (t) => {
      tracks = tracks.map((track) => (track.end > t ? { ...track, start: t, end: t } : track));
      joinedAt = joinedAt.map((at) => Math.min(at, t));
      for (const w of [shrug, hop, cheer]) if (w) w.until = Math.min(w.until, t);
      if (lean.end > t) lean = { ...lean, start: t, end: t };
    },

    busy: (t) =>
      tracks.some((track) => track.end > t) ||
      joinedAt.some((at) => at > t) ||
      [shrug, hop, cheer].some((w) => w !== null && w.until > t) ||
      lean.end > t,

    at: (t, idle) => {
      const k = size.w / 358;
      const leaning = leanAt(t);
      const latest = joinedAt.reduce((last, at, i) => (at <= t ? i : last), -1);
      const hopping = hop && within(hop, t) ? hop : null;
      const mode = scene?.crowd ?? "home";
      tracks.forEach((track, i) => {
        const f = figures[i];
        const p = progress(track, t);
        const s = spotAt(track, t);
        const { group } = track.to;
        const lit = group >= 0 && joinedAt[group] <= t;
        const running = p > 0 && p < 1 && !fade;
        const cheering = within(cheer, t) && (cheer?.who === "all" || (group >= 0 && group === latest));
        f.x = s.x;
        f.up = s.up;
        f.scale = s.scale;
        f.alpha = fade && p > 0 && p < 1 && (track.from.x !== track.to.x || track.from.up !== track.to.up) ? Math.abs(1 - 2 * p) : 1;
        f.pose = cheering ? "up" : within(shrug, t) && group < 0 ? "shrug" : "stand";
        f.turn = 0;
        if (mode === "regulars" || mode === "walk_ins") f.tint = p >= 0.5 ? mode : "crowd";
        else if (mode === "split") f.tint = p < 0.5 ? "crowd" : track.to.x < size.w / 2 ? "regulars" : "walk_ins";
        else f.tint = !lit ? "crowd" : group === latest ? "new" : "lit";
        if (running) {
          f.up += Math.abs(Math.sin(t / 62 + i)) * 4 * k;
          f.turn = 0.14 * Math.sign(track.to.x - track.from.x);
        } else if (!fade) {
          if (cheering) f.up += Math.abs(Math.sin(t / 130 + i)) * 5 * k;
          else if (hopping) {
            const since = t - hopping.from - (s.x / size.w) * Math.max(0, hopping.until - hopping.from - HOP_MS);
            if (since > 0 && since < HOP_MS) f.up += Math.sin((since / HOP_MS) * Math.PI) * 6 * k;
          } else if (idle) f.up += (Math.sin(t / 520 + i * 1.7) + 1) * 0.6 * k;
        }
        if (leaning) {
          f.turn -= leaning * BRACE;
          // A group holds its place above its answer.
          if (group < 0 || !size.roomy) f.x += leaning * SLIDE * k * (0.6 + ((i * 31) % 10) / 12);
        }
      });
      return figures;
    },
  };
  return model;
};
