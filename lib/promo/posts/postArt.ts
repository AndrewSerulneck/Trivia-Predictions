import { pictureFont, type PictureFontId } from "@/lib/socialShare/pictureFonts";
import { circlePath, deg, emptyBlocks, pathShape, roundedRectPath, solid, strokeOf, ticketPath, type Blocks } from "@/lib/promo/promoArt";
import type { PostTheme, Rect } from "@/lib/promo/posts/postTypes";

// The drawn signs and photo windows of the bars' posts (docs/instagram-growth-plan.md Phases B2 and B3). Artwork is generic: never a
// team's, a league's or an event's mark (I14).

type Emblem = PostTheme["emblem"];
const n = (value: number): string => String(Math.round(value * 100) / 100);

// ── Signs ──

const HEAVIEST: Record<PictureFontId, number> = { "league-gothic": 400, archivo: 900, "archivo-wide": 900, "abril-fatface": 400, fraunces: 600 };

/** A character as a sign, its capital height `size`, centred on (cx, cy). */
export const letterEmblem =
  (letter: string): Emblem =>
  ({ cx, cy, size, color, face }): Blocks => {
    const px = size / 0.7;
    return {
      ...emptyBlocks(),
      text: [{ text: letter, x: cx, y: cy + size / 2, maxWidth: px * 1.2, font: pictureFont(face, HEAVIEST[face], Math.round(px)), color, align: "center", baseline: "alphabetic" }],
    };
  };

/** One layer of a drawing: filled, or a line `stroke` wide; in the sign's color, or in `cut` as if cut out of it. */
type Layer = { d: string; stroke?: number; cut?: boolean };

/** A drawing in its own units, centred on (0, 0) and `height` tall. */
export const drawnEmblem =
  (layers: readonly Layer[], height: number, tilt = 0): Emblem =>
  ({ cx, cy, size, color, cut }): Blocks => ({
    ...emptyBlocks(),
    shapes: layers.map(({ d, stroke, cut: isCut }) => {
      const paint = isCut ? cut : color;
      const transform = { x: cx, y: cy, scale: size / height, ...(tilt ? { rotate: deg(tilt) } : {}) };
      return pathShape(d, stroke ? { stroke: strokeOf(paint, stroke, { cap: "round", join: "round" }), transform } : { fill: solid(paint), transform });
    }),
  });

const starPath = (scale: number, y = 0): string =>
  `${[[0, -10], [2.9, -3.4], [10, -2.7], [4.6, 2], [6.2, 9], [0, 5.3], [-6.2, 9], [-4.6, 2], [-10, -2.7], [-2.9, -3.4]]
    .map(([px, py], index) => `${index === 0 ? "M" : "L"}${n(px * scale)} ${n(py * scale + y)}`)
    .join(" ")} Z`;

export const starEmblem = drawnEmblem([{ d: starPath(1) }], 19);

export const boltEmblem = drawnEmblem([{ d: "M16 -50 L-32 9 H-5 L-16 50 L32 -11 H5 Z" }], 100);

const FOOTBALL = "M-88 0C-66 -42 -30 -50 0 -50S66 -42 88 0C66 42 30 50 0 50S-66 42 -88 0Z";
const LACES = "M-32 0H32M-22 -10V10M-7 -10V10M7 -10V10M22 -10V10";
const STRIPES = "M-58 -33C-49 -12 -49 12 -58 33M58 -33C49 -12 49 12 58 33";
export const footballEmblem = drawnEmblem([{ d: FOOTBALL }, { d: LACES, stroke: 5, cut: true }, { d: STRIPES, stroke: 6, cut: true }], 116, -18);
/** Laces alone, for a window that is itself a football. */
export const lacesEmblem = drawnEmblem([{ d: LACES, stroke: 5 }, { d: STRIPES, stroke: 6 }], 74);

export const letterTileEmblem =
  (letter: string): Emblem =>
  (at) => ({
    shapes: drawnEmblem([{ d: roundedRectPath(-50, -50, 100, 100, 16) }], 100)(at).shapes,
    text: letterEmblem(letter)({ ...at, size: at.size * 0.56, color: at.cut }).text,
  });

/** A cup with a tick on it: pick the winner. */
export const trophyEmblem = drawnEmblem(
  [
    { d: "M-41 -56H-66V-42C-66 -22 -52 -9 -34 -7M41 -56H66V-42C66 -22 52 -9 34 -7", stroke: 10 },
    { d: "M-42 -70H42V-24C42 8 23 26 10 29V46H36V70H-36V46H-10V29C-23 26 -42 8 -42 -24Z" },
    { d: "M-19 -27L-5 -12L21 -44", stroke: 11, cut: true },
  ],
  146,
);

const person = (x: number, y: number, scale: number): string => {
  const at = (px: number, py: number) => `${n(x + px * scale)} ${n(y + py * scale)}`;
  return `${circlePath(x, y - 27 * scale, 21 * scale)} M${at(-40, 50)} C${at(-40, 14)} ${at(-24, 1)} ${at(0, 1)} C${at(24, 1)} ${at(40, 14)} ${at(40, 50)} Z`;
};
/** Three friends, shoulder to shoulder. */
export const teamEmblem = drawnEmblem([{ d: person(-50, 9, 0.82) }, { d: person(50, 9, 0.82) }, { d: person(0, 0, 1), stroke: 11, cut: true }, { d: person(0, 0, 1) }], 100);

const blank = (x: number, y: number): string => roundedRectPath(x - 14, y - 19, 28, 38, 5);
const BLANKS = [-34, 0, 34].map((x) => blank(x, 0)).join(" ");
/** Three blank letters, for a window that is itself a speech bubble. */
export const blanksEmblem = drawnEmblem([{ d: BLANKS }], 58);
export const phraseEmblem = drawnEmblem([{ d: `${roundedRectPath(-62, -48, 124, 80, 16)} M10 30 L46 56 L42 30 Z` }, { d: [-34, 0, 34].map((x) => blank(x, -8)).join(" "), cut: true }], 104);

const CELLS = [0, 1, 2, 3, 4];
const cellAt = (index: number): number => (index - 2) * 18;
const isMarked = (column: number, row: number): boolean => column + row === 4;
/** A bingo card with five in a row marked. */
export const bingoEmblem = drawnEmblem(
  [
    { d: roundedRectPath(-50, -50, 100, 100, 9) },
    { d: CELLS.flatMap((row) => CELLS.map((column) => roundedRectPath(cellAt(column) - 7.5, cellAt(row) - 7.5, 15, 15, 2))).join(" "), cut: true },
    { d: CELLS.flatMap((row) => CELLS.filter((column) => isMarked(column, row)).map((column) => circlePath(cellAt(column), cellAt(row), 6))).join(" ") },
  ],
  100,
);

/** A plain jersey with a star. */
export const jerseyEmblem = drawnEmblem(
  [{ d: "M-18 -50C-11 -39 11 -39 18 -50L44 -40L60 -8L39 3L33 -7V50H-33V-7L-39 3L-60 -8L-44 -40Z" }, { d: starPath(1.7, 8), cut: true }],
  100,
);

/** Part of a squares board, the winning square with a ball in it. */
export const boardEmblem = drawnEmblem(
  [
    { d: [-1, 0, 1].flatMap((row) => [-1, 0, 1].map((column) => roundedRectPath(column * 35 - 15, row * 35 - 15, 30, 30, 4))).join(" ") },
    { d: "M-12 0C-9 -6 -4 -7.5 0 -7.5S9 -6 12 0C9 6 4 7.5 0 7.5S-9 6 -12 0Z", cut: true },
    { d: "M-5 0H5M-3 -2V2M0 -2V2M3 -2V2", stroke: 1.2 },
  ],
  100,
);

const BRANCHES = [-1, 1].map((side) => `M${side * 88} -46H${side * 66}V-18H${side * 88}M${side * 88} 18H${side * 66}V46H${side * 88}M${side * 66} -32H${side * 46}V32H${side * 66}M${side * 46} 0H${side * 34}`).join("");
/** Two halves of a bracket meeting at a ball. */
export const bracketEmblem = drawnEmblem(
  [
    { d: BRANCHES, stroke: 6 },
    { d: circlePath(0, 0, 27) },
    { d: "M-27 0H27M0 -27V27M-19 -19Q-7 0 -19 19M19 -19Q7 0 19 19", stroke: 2.6, cut: true },
  ],
  108,
);

// ── Bold Color's windows ──

type Window = PostTheme["window"];

export const plainWindow: Window = ({ x, y, width, height }) => `M${n(x)} ${n(y)}H${n(x + width)}V${n(y + height)}H${n(x)}Z`;

export const roundWindow =
  (radius: number): Window =>
  ({ x, y, width, height }) =>
    roundedRectPath(x, y, width, height, radius);

export const BUBBLE_TAIL = 76;
/** A speech bubble with its tail at the bottom left. */
export const speechBubble: Window = ({ x, y, width, height }) => {
  const [r, right, bottom] = [44, x + width, y + height - BUBBLE_TAIL];
  return (
    `M${n(x + r)} ${n(y)}H${n(right - r)}A${r} ${r} 0 0 1 ${n(right)} ${n(y + r)}V${n(bottom - r)}A${r} ${r} 0 0 1 ${n(right - r)} ${n(bottom)}` +
    `H${n(x + 430)}L${n(x + 290)} ${n(y + height)}V${n(bottom)}H${n(x + r)}A${r} ${r} 0 0 1 ${n(x)} ${n(bottom - r)}V${n(y + r)}A${r} ${r} 0 0 1 ${n(x + r)} ${n(y)}Z`
  );
};
/** A rounder bubble with its tail at the bottom right. */
export const answerBubble: Window = ({ x, y, width, height }) => {
  const [r, right, bottom] = [110, x + width, y + height - BUBBLE_TAIL];
  return (
    `M${n(x + r)} ${n(y)}H${n(right - r)}A${r} ${r} 0 0 1 ${n(right)} ${n(y + r)}V${n(bottom - r)}A${r} ${r} 0 0 1 ${n(right - r)} ${n(bottom)}` +
    `H${n(right - 250)}L${n(right - 170)} ${n(y + height)}L${n(right - 380)} ${n(bottom)}H${n(x + r)}A${r} ${r} 0 0 1 ${n(x)} ${n(bottom - r)}V${n(y + r)}A${r} ${r} 0 0 1 ${n(x + r)} ${n(y)}Z`
  );
};
export const aboveTail = ({ height }: Rect): number => height - BUBBLE_TAIL;

/** Leaning forward. */
export const slantWindow: Window = ({ x, y, width, height }) => `M${n(x + 110)} ${n(y)}H${n(x + width)}L${n(x + width - 110)} ${n(y + height)}H${n(x)}Z`;

export const footballWindow: Window = ({ x, y, width, height }) => {
  const at = (px: number, py: number) => `${n(x + width / 2 + (px / 88) * (width / 2))} ${n(y + height / 2 + (py / 50) * (height / 2))}`;
  return `M${at(-88, 0)}C${at(-70, -42)} ${at(-34, -50)} ${at(0, -50)}C${at(34, -50)} ${at(70, -42)} ${at(88, 0)}C${at(70, 42)} ${at(34, 50)} ${at(0, 50)}C${at(-34, 50)} ${at(-70, 42)} ${at(-88, 0)}Z`;
};

export const ticketWindow: Window = ({ x, y, width, height }) => ticketPath(x, y, width, height, 30, 52);

/** Three round tops side by side, like heads in a row. */
export const archesWindow: Window = ({ x, y, width, height }) => {
  const r = width / 6;
  const shoulder = y + Math.min(r, height * 0.4);
  const top = Math.min(r, height * 0.4);
  const arcs = [1, 2, 3].map((index) => `A${n(r)} ${n(top)} 0 0 1 ${n(x + r * 2 * index)} ${n(shoulder)}`).join("");
  return `M${n(x)} ${n(shoulder)}${arcs}V${n(y + height)}H${n(x)}Z`;
};

/** A sheet of squares, `columns` across. */
export const boardWindow: Window = ({ x, y, width, height }) => {
  const gap = 12;
  const columns = 5;
  const cell = (width - gap * (columns - 1)) / columns;
  const rows = Math.max(2, Math.round((height + gap) / (cell + gap)));
  const tall = (height - gap * (rows - 1)) / rows;
  return Array.from({ length: rows * columns }, (_, index) => roundedRectPath(x + (index % columns) * (cell + gap), y + Math.floor(index / columns) * (tall + gap), cell, tall, 10)).join(" ");
};

/** A card torn off a pad: round bites along the top and bottom. */
export const padWindow: Window = ({ x, y, width, height }) => {
  const bites = 13;
  const r = 20;
  const flat = (width - bites * r * 2) / (bites + 1);
  const along = (sign: 1 | -1) => Array.from({ length: bites }, () => `h${n(flat * sign)}a${r} ${r} 0 0 0 ${n(r * 2 * sign)} 0`).join("");
  return `M${n(x)} ${n(y)}${along(1)}H${n(x + width)}V${n(y + height)}${along(-1)}H${n(x)}Z`;
};

const SHIELD_POINT = 0.2;
export const shieldWindow: Window = ({ x, y, width, height }) =>
  `M${n(x)} ${n(y)}H${n(x + width)}V${n(y + height * (1 - SHIELD_POINT))}L${n(x + width / 2)} ${n(y + height)}L${n(x)} ${n(y + height * (1 - SHIELD_POINT))}Z`;
export const aboveShieldPoint = ({ height }: Rect): number => height * (1 - SHIELD_POINT / 2);
