// Drawing the crowd (docs/crowd-sourced-plan.md Phase 8). Each person is drawn once, from curves, into a sheet of
// pictures; a frame only copies from it, which a cheap phone can do a hundred times over. No image files.
import type { Figure, Pose, Tint } from "@/components/crowd-sourced/fx/crowd";
import { stageScale } from "@/components/crowd-sourced/fx/layout";
import { seededRandom } from "@/lib/crowdSourced/random";

/** Sky and orange are the teams' own colours, lime the game's accent (lib/themeTokens.ts `crowdSourced`). */
export const TEAM_FILL = { regulars: "#7DD3FC", walk_ins: "#FB923C" } as const;
export const ACCENT_FILL = "#BEF264";
const CROWD_FILLS = ["#8C4A70", "#7A3B5E", "#9A5A7E"];
const FILLS: string[] = [...CROWD_FILLS, "#FFF1C9", ACCENT_FILL, TEAM_FILL.regulars, TEAM_FILL.walk_ins];
const FILL_OF: Record<Exclude<Tint, "crowd">, number> = { lit: 3, new: 4, regulars: 5, walk_ins: 6 };
const POSES: Pose[] = ["stand", "shrug", "up"];

/** One picture, before scaling: room for raised arms, feet at (9, 19). */
const CELL_W = 18;
const CELL_H = 21;
const FOOT_X = 9;
const FOOT_Y = 19;

const person = (c: CanvasRenderingContext2D, fill: string, pose: Pose): void => {
  c.fillStyle = fill;
  c.strokeStyle = fill;
  c.lineCap = "round";
  c.lineWidth = 1.5;
  c.beginPath();
  c.arc(0, -9, 2.7, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.moveTo(-3.4, 0);
  c.lineTo(-3.4, -3);
  c.quadraticCurveTo(-3.4, -6, 0, -6);
  c.quadraticCurveTo(3.4, -6, 3.4, -3);
  c.lineTo(3.4, 0);
  c.closePath();
  c.fill();
  if (pose === "stand") return;
  c.beginPath();
  for (const side of [-1, 1]) {
    c.moveTo(side * 2.5, -4.2);
    if (pose === "up") c.lineTo(side * 5.4, -12);
    else {
      c.lineTo(side * 5.2, -2.8);
      c.lineTo(side * 7, -5.4);
    }
  }
  c.stroke();
};

export interface Sheet {
  canvas: HTMLCanvasElement;
  /** Canvas pixels for one unit of a person. */
  k: number;
}

/** Null where a canvas can't be made: the stage then shows its answers without people. */
export const createSheet = (k: number): Sheet | null => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(CELL_W * k) * FILLS.length;
  canvas.height = Math.ceil(CELL_H * k) * POSES.length;
  const c = canvas.getContext("2d");
  if (!c) return null;
  FILLS.forEach((fill, col) =>
    POSES.forEach((pose, row) => {
      c.setTransform(k, 0, 0, k, col * Math.ceil(CELL_W * k) + FOOT_X * k, row * Math.ceil(CELL_H * k) + FOOT_Y * k);
      person(c, fill, pose);
    }),
  );
  return { canvas, k };
};

const byDepth = (a: Figure, b: Figure): number => b.up - a.up;
const sorted: Figure[] = [];

/** `k`: canvas pixels per CSS pixel. `h`: the stage's height in CSS pixels. */
export const drawFigures = (c: CanvasRenderingContext2D, sheet: Sheet, figures: readonly Figure[], h: number, k: number): void => {
  const w = Math.ceil(CELL_W * sheet.k);
  const tall = Math.ceil(CELL_H * sheet.k);
  sorted.length = 0;
  for (const f of figures) if (f.alpha > 0.01) sorted.push(f);
  for (const f of sorted.sort(byDepth)) {
    const s = (f.scale * k) / sheet.k;
    const cos = f.turn ? Math.cos(f.turn) * s : s;
    const sin = f.turn ? Math.sin(f.turn) * s : 0;
    c.setTransform(cos, sin, -sin, cos, f.x * k, (h - f.up) * k);
    c.globalAlpha = f.alpha;
    const col = f.tint === "crowd" ? f.shade : FILL_OF[f.tint];
    c.drawImage(sheet.canvas, col * w, POSES.indexOf(f.pose) * tall, w, tall, -FOOT_X * sheet.k, -FOOT_Y * sheet.k, w, tall);
  }
  c.globalAlpha = 1;
};

export const CONFETTI_MS = 3_200;

/** Paper falling on the winners. A function of time, like everything else. */
export const drawConfetti = (
  c: CanvasRenderingContext2D, seed: number, sinceMs: number, size: { w: number; h: number }, k: number, colors: readonly string[], n: number,
): void => {
  if (sinceMs < 0 || sinceMs >= CONFETTI_MS || colors.length === 0) return;
  const random = seededRandom(seed);
  const unit = stageScale(size.w);
  for (let i = 0; i < n; i += 1) {
    const [x, late, fall, sway, spin] = [random(), random(), random(), random(), random()];
    const t = (sinceMs - late * 900) / (1_500 + fall * 800);
    if (t <= 0 || t >= 1) continue;
    const angle = spin * 6 + t * (4 + spin * 6);
    const px = x * size.w + Math.sin(t * 5 + sway * 6) * 14 * unit;
    const py = -8 + t * (size.h + 16);
    // Turning paper: narrower as it shows its edge.
    c.setTransform(Math.cos(angle) * k, Math.sin(angle) * k, -Math.sin(angle) * k, Math.cos(angle) * k, px * k, py * k);
    c.globalAlpha = Math.min(1, (1 - t) * 5);
    c.fillStyle = colors[i % colors.length];
    c.fillRect(-3.5 * unit, -2 * unit * Math.abs(Math.cos(angle * 1.3)), 7 * unit, 4 * unit * Math.abs(Math.cos(angle * 1.3)));
  }
  c.globalAlpha = 1;
};
