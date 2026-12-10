// The survey page's crowd of 100 and its bursts, as approved in S2 (docs/crowd-sourced-mockups/survey/project/Main.dc.html,
// look A; D106, D107). Everything is a function of the time since the moment began: nothing here keeps state.
import { drawPerson } from "@/lib/crowdFigure";
import { SURVEY_THEME } from "@/lib/themeTokens";

const INK = SURVEY_THEME.canvas;

export type MomentKind = "none" | "intro" | "all" | "common" | "rare" | "first" | "skip";

export interface Moment {
  /** Counts up: one per moment, so each plays once. */
  id: number;
  kind: MomentKind;
  /** How many light up beside you. */
  count: number;
  ms: number;
  /** Tapped away. */
  done: boolean;
}

const YOU = 87;
const COLUMNS = 25;
const ROWS = 4;
const JUMP_MS = 320;

const ease = (x: number): number => Math.max(0, Math.min(1, x));

interface Spot {
  x: number;
  y: number;
  scale: number;
}

const places = (w: number, h: number): Spot[] => {
  const pitch = (w - 20) / (COLUMNS - 0.5);
  // A short panel (the keyboard is up) shrinks the people, so they don't pile on one another.
  const base = Math.min(pitch / 7.6, h / 52);
  const floor = Math.min(8, h * 0.08);
  return Array.from({ length: ROWS * COLUMNS }, (_, i) => {
    const row = Math.floor(i / COLUMNS);
    const column = i % COLUMNS;
    const jitter = ((i * 73) % 7) - 3;
    return {
      x: 10 + pitch * (column + (row % 2 ? 0.5 : 0)) + jitter * 0.4,
      y: h - floor - (ROWS - 1 - row) * Math.min((26 * base) / 1.8, (h * 0.5) / 3.2),
      scale: base * (0.78 + (0.22 * row) / (ROWS - 1)),
    };
  });
};

/** Who is lit, and how long after the moment began each one lights. */
export const litPeople = (kind: MomentKind, count: number, seed: number): Map<number, number> => {
  const lit = new Map<number, number>();
  if (kind === "none" || kind === "skip") return lit;
  if (kind === "all") {
    for (let i = 0; i < ROWS * COLUMNS; i += 1) lit.set(i, (((i * 37) % 100) / 100) * 600);
    return lit;
  }
  if (kind !== "intro") lit.set(YOU, 0);
  if (kind === "first") return lit;
  const others = Array.from({ length: ROWS * COLUMNS }, (_, i) => i).filter((i) => i !== YOU);
  others.sort((a, b) => ((a * 37 + seed * 17) % 101) - ((b * 37 + seed * 17) % 101));
  const n = Math.max(0, Math.min(others.length, count));
  const spread = kind === "intro" ? 600 : 260;
  for (let j = 0; j < n; j += 1) lit.set(others[j], 60 + (j / Math.max(1, n)) * spread);
  return lit;
};

const personAt = (c: CanvasRenderingContext2D, x: number, y: number, scale: number, fill: string, pose: "stand" | "up" | "shrug"): void => {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  drawPerson(c, fill, pose);
  c.restore();
};

/** `t`: milliseconds since the moment began. `settled`: show how it ends, with nothing moving. */
export const drawCrowd = (
  c: CanvasRenderingContext2D, size: { w: number; h: number }, moment: Moment, t: number, settled: boolean,
): void => {
  const { w, h } = size;
  const { kind } = moment;
  const background = c.createRadialGradient(w / 2, h * 0.2, 8, w / 2, h * 0.2, w * 0.85);
  background.addColorStop(0, INK.top);
  background.addColorStop(1, INK.bottom);
  c.fillStyle = background;
  c.fillRect(0, 0, w, h);

  const spots = places(w, h);
  const lit = litPeople(kind, moment.count, moment.id);

  if (kind === "rare" && lit.size) {
    let sum = 0;
    for (const i of lit.keys()) sum += spots[i].x;
    const x = sum / lit.size;
    const strength = settled ? 1 : ease(t / 300);
    const beam = c.createLinearGradient(0, 0, 0, h);
    beam.addColorStop(0, `rgba(${INK.beam},${0.34 * strength})`);
    beam.addColorStop(1, `rgba(${INK.beam},0)`);
    c.fillStyle = beam;
    c.beginPath();
    c.moveTo(x - 6, 0);
    c.lineTo(x + 6, 0);
    c.lineTo(x + w * 0.16, h);
    c.lineTo(x - w * 0.16, h);
    c.closePath();
    c.fill();
  }

  const jumps = kind === "common" || kind === "first" || kind === "all" || kind === "intro";
  spots.forEach((spot, i) => {
    const delay = lit.get(i);
    let fill: string = INK.figures[i % INK.figures.length];
    let pose: "stand" | "up" | "shrug" = "stand";
    let lift = 0;
    let alpha = 1;
    if (kind === "rare" && delay === undefined) alpha = settled ? 0.4 : 1 - 0.6 * ease(t / 300);
    if (kind === "skip" && !settled && t < 650) pose = "shrug";
    if (delay !== undefined) {
      const q = settled ? 1 : (t - delay) / JUMP_MS;
      if (q >= 0) {
        fill = i === YOU && kind !== "all" ? INK.you : INK.lit;
        if (!settled && jumps && q < 1) {
          const height = i === YOU && kind === "first" ? 16 : kind === "intro" ? 5 : 10;
          lift = (Math.sin(Math.PI * q) * height * spot.scale) / 1.8;
          if (kind !== "intro") pose = "up";
        }
      }
    }
    c.globalAlpha = alpha;
    personAt(c, spot.x, spot.y - lift, spot.scale, fill, pose);
    c.globalAlpha = 1;
  });

  // The first to say it: a burst around you.
  if (kind === "first" && !settled && t < 700) {
    const you = spots[YOU];
    const q = ease(t / 650);
    const radius = 8 + 46 * (1 - (1 - q) ** 2);
    for (let j = 0; j < 14; j += 1) {
      const angle = (j / 14) * Math.PI * 2;
      c.fillStyle = j % 2 ? INK.lit : INK.cream;
      c.globalAlpha = 1 - q;
      c.beginPath();
      c.arc(you.x + Math.cos(angle) * radius, you.y - (10 * you.scale) / 1.8 + Math.sin(angle) * radius * 0.8, 2.6, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  }
};

export interface Flyer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  fill: string;
  scale: number;
  delay: number;
}

/** Little people thrown up from the bottom of the screen: every 10, and at 25, 50 and 100. */
export const flyers = (size: { w: number; h: number }, n: number, seed: number): Flyer[] => {
  const { w, h } = size;
  const k = Math.min(1, w / 390);
  const tall = Math.max(0.75, h / 844);
  let s = 7 + seed * 13;
  const random = (): number => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  const fills = [INK.lit, INK.lit, INK.cream, INK.pink];
  return Array.from({ length: n }, (_, i) => ({
    x: w * (0.1 + 0.8 * random()),
    y: h + 20,
    vx: (random() - 0.5) * 520 * k,
    vy: -(900 + random() * 650) * tall,
    spin: (random() - 0.5) * 9,
    fill: fills[i % fills.length],
    scale: 2.2 + random() * 1.6,
    delay: random() * 220,
  }));
};

export const drawBurst = (c: CanvasRenderingContext2D, size: { w: number; h: number }, people: readonly Flyer[], t: number, ms: number): void => {
  const gravity = 1500 * Math.max(0.75, size.h / 844);
  for (const p of people) {
    const s = (t - p.delay) / 1000;
    if (s < 0) continue;
    c.save();
    c.translate(p.x + p.vx * s, p.y + p.vy * s + 0.5 * gravity * s * s);
    c.rotate(p.spin * s);
    c.globalAlpha = Math.max(0, 1 - Math.max(0, (t - ms + 350) / 350));
    c.scale(p.scale, p.scale);
    drawPerson(c, p.fill, "up");
    c.restore();
  }
  c.globalAlpha = 1;
};

/** Sizes a canvas for the screen it's on and clears it. Null where there is no drawing (the page works without). */
export const prepare = (canvas: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D | null => {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const width = Math.round(w * ratio);
  const height = Math.round(h * ratio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const c = canvas.getContext("2d");
  if (!c) return null;
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, w, h);
  return c;
};
