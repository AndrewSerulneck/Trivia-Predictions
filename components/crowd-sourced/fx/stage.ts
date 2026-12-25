// The crowd's one canvas and one animation loop (docs/crowd-sourced-plan.md Phase 8). It draws only while something is
// changing, a few times a second while the crowd stands about, and not at all when the page is hidden. Nothing here is
// asked by, or waits for, the game: a phone that can't draw plays on without the picture.
import { CONFETTI_MS, createSheet, drawConfetti, drawFigures, type Sheet } from "@/components/crowd-sourced/fx/draw";
import { createCrowd, NO_BEATS, type Beats, type Figure } from "@/components/crowd-sourced/fx/crowd";
import { GROUP_SCALE, stageScale, type Scene, type StageSize } from "@/components/crowd-sourced/fx/layout";
import { backingScale, createQuality, idleGapMs, type Quality } from "@/components/crowd-sourced/fx/quality";

export interface Confetti {
  at: number;
  colors: readonly string[];
}

export interface StageShow {
  beats: Beats;
  confetti: Confetti | null;
}

export interface CrowdStageEngine {
  /** Binds to a canvas. Returns what lets it go again. */
  attach: (canvas: HTMLCanvasElement, measure: () => StageSize) => () => void;
  /** Null `show`: straight there. */
  show: (scene: Scene, show: StageShow | null) => void;
  /** The stage may have changed shape. */
  resize: () => void;
  /** Ends the moment being played. */
  settle: () => void;
  /** For tests and the dev panel. */
  inspect: () => { running: boolean; attached: boolean; tier: Quality; figures: readonly Figure[] };
}

export const reducedMotion = (): boolean =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const sameSize = (a: StageSize, b: StageSize): boolean =>
  a.w === b.w && a.h === b.h && a.gap === b.gap && a.roomy === b.roomy && a.boxes.length === b.boxes.length &&
  a.boxes.every((x, i) => x.x === b.boxes[i].x && x.y === b.boxes[i].y && x.w === b.boxes[i].w && x.h === b.boxes[i].h);

const NO_SIZE: StageSize = { w: 1, h: 1, boxes: [], roomy: false };
/** A 120 Hz phone needn't draw every frame: this halves it, and lets 60 and 90 Hz through. */
const LEAST_GAP_MS = 10;
/** How long the crowd takes to part for the clock, or to close up again. */
const PART_MS = 500;
const CONFETTI = { full: 70, lite: 35, low: 0 } as const;

export const createStageEngine = (): CrowdStageEngine => {
  const crowd = createCrowd();
  const quality = createQuality();
  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let measure: () => StageSize = () => NO_SIZE;
  let size = NO_SIZE;
  let scene: Scene | null = null;
  let sheet: Sheet | null = null;
  let k = 1;
  let confetti: { from: number; colors: readonly string[] } | null = null;
  let raf = 0;
  let lastFrame = 0;
  let lastDraw = -Infinity;

  const now = (): number => performance.now();

  const fit = (): void => {
    if (!canvas) return;
    k = backingScale(window.devicePixelRatio || 1, quality.tier());
    canvas.width = Math.max(1, Math.round(size.w * k));
    canvas.height = Math.max(1, Math.round(size.h * k));
    const unit = Math.max(0.5, GROUP_SCALE * stageScale(size.w) * k);
    if (!sheet || sheet.k !== unit) sheet = createSheet(unit);
  };

  const draw = (t: number): void => {
    if (!ctx || !canvas || !sheet) return;
    const idle = quality.tier() !== "low" && !reducedMotion();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawFigures(ctx, sheet, crowd.at(t, idle), size.h, k);
    if (confetti) drawConfetti(ctx, scene?.seed ?? 1, t - confetti.from, size, k, confetti.colors, CONFETTI[quality.tier()]);
    lastDraw = t;
  };

  const busyAt = (t: number): boolean => crowd.busy(t) || (confetti !== null && t < confetti.from + CONFETTI_MS);

  const loop = (): void => {
    raf = 0;
    if (!ctx || !scene) return;
    const t = now();
    const busy = busyAt(t);
    if (busy && quality.frame(lastFrame ? t - lastFrame : 0, t)) fit();
    lastFrame = busy ? t : 0;
    const gap = reducedMotion() ? Infinity : idleGapMs(quality.tier());
    if (t - lastDraw >= (busy ? LEAST_GAP_MS : gap)) draw(t);
    if (busy || gap !== Infinity) raf = requestAnimationFrame(loop);
  };

  const stop = (): void => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    lastFrame = 0;
  };

  /** Draws now and keeps going for as long as there is something to draw. */
  const wake = (): void => {
    if (!ctx || !scene || document.hidden) return;
    draw(now());
    if (!raf) {
      quality.rest();
      raf = requestAnimationFrame(loop);
    }
  };

  const remeasure = (): boolean => {
    const next = measure();
    if (sameSize(size, next)) return false;
    size = next;
    fit();
    return true;
  };

  return {
    attach: (element, measureStage) => {
      canvas = element;
      measure = measureStage;
      try {
        ctx = element.getContext("2d");
      } catch {
        ctx = null;
      }
      size = measure();
      fit();
      if (scene) crowd.go(scene, size, null, now(), reducedMotion());
      const onVisible = () => {
        if (document.hidden) stop();
        else wake();
      };
      document.addEventListener("visibilitychange", onVisible);
      wake();
      return () => {
        stop();
        document.removeEventListener("visibilitychange", onVisible);
        canvas = null;
        ctx = null;
        sheet = null;
        confetti = null;
        size = NO_SIZE;
      };
    },
    show: (next, show) => {
      scene = next;
      // Nothing to draw on (the keyboard is up): it starts from this scene when the stage is back.
      if (!canvas) return;
      const { gap } = size;
      remeasure();
      const t = now();
      const reduced = reducedMotion();
      const beats = show?.beats ?? null;
      const parting = gap !== undefined && size.gap !== undefined && gap !== size.gap && !beats?.move;
      crowd.go(next, size, parting ? { ...(beats ?? NO_BEATS), move: { at: 0, over: PART_MS } } : beats, t, reduced);
      confetti = show?.confetti && !reduced ? { from: t + show.confetti.at, colors: show.confetti.colors } : null;
      wake();
    },
    resize: () => {
      if (!canvas || !remeasure()) return;
      crowd.resize(size);
      wake();
    },
    settle: () => {
      if (!canvas) return;
      crowd.settle(now());
      confetti = null;
      wake();
    },
    inspect: () => ({ running: raf !== 0, attached: canvas !== null, tier: quality.tier(), figures: crowd.at(now(), false) }),
  };
};
