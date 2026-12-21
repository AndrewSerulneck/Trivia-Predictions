import {
  CARD_SHADOW,
  ellipseGlow,
  font,
  pathShape,
  rectShape,
  roundedRectPath,
  scaleY,
  solid,
  strokeOf,
  textLine,
  type Blocks,
} from "@/lib/promo/promoArt";
import { PRIZE_PANEL_WIDTH, PRIZE_PANEL_X } from "@/lib/promo/promoPrizePanel";
import { progress } from "@/lib/promo/promoMotion";
import { easeOut, lerp } from "@/lib/promo/promoReel";
import type { PromoTheme, ReelMotionFrame, ThemeStage } from "@/lib/promo/promoThemeTypes";

// Snatchphrase: night indigo, speech bubbles holding half-filled tiles, and the name spelled in amber tiles (the Venue
// Home button's look; docs/snatchphrase-plan.md D11: our own). Without a prize the picture shows a sample board.
// Reel: the bubbles rise into place, each filling its tiles as it arrives.

const NIGHT = "#0F0B2E";
const INDIGO = "#1E1B4B";
const BUBBLE = "#312E81";
const RIM = "#818CF8";
const AMBER = "#FCD34D";
const EDGE = "#B45309";
const CREAM = "#FFFBEB";

// ── Speech bubbles (decoration) ──

/** [x, y (Post), scale, which of its three tiles are filled, the tail's side]. */
const BUBBLES: readonly (readonly [number, number, number, readonly boolean[], -1 | 1])[] = [
  [135, 92, 0.9, [true, false, true], 1],
  [945, 100, 0.75, [false, true, false], -1],
  [90, 800, 0.7, [false, false, true], 1],
  [995, 830, 0.75, [true, true, false], -1],
  [170, 1235, 0.65, [true, false, false], 1],
  [985, 1130, 0.72, [false, true, true], -1],
];

/** One bubble centred on (x, y), 220 × 130 at scale 1. */
const bubble = (x: number, y: number, scale: number, filled: readonly boolean[], tail: -1 | 1): Blocks => {
  const transform = { x, y, scale };
  return {
    shapes: [
      pathShape(`M ${tail * 30} 50 L ${tail * 62} 104 L ${tail * 76} 50 Z`, { fill: solid(BUBBLE), transform, opacity: 0.8 }),
      pathShape(roundedRectPath(-110, -65, 220, 130, 36), { fill: solid(BUBBLE), stroke: strokeOf(RIM, 4), transform, opacity: 0.8 }),
      ...filled.map((shown, index) =>
        rectShape(-78 + index * 56, -30, 44, 60, 10, {
          fill: solid(shown ? AMBER : INDIGO),
          stroke: strokeOf(shown ? AMBER : RIM, 3),
          transform,
        }),
      ),
    ],
    text: [],
  };
};

const merge = (parts: readonly Blocks[]): Blocks => ({ shapes: parts.flatMap((part) => part.shapes), text: [] });

const sky = ({ width, height }: ThemeStage): Blocks => ({
  shapes: [
    ellipseGlow(width, height, { cx: 0.5, cy: 0.3, rx: 1.1, ry: 0.8 }, [
      [0, "#3730A3"],
      [0.55, INDIGO],
      [1, NIGHT],
    ]),
  ],
  text: [],
});

/** `k(index)`: how far each bubble has risen into place, 0 → 1. At 1 it is the picture. */
const bubbles = ({ height }: ThemeStage, k: (index: number) => number): Blocks => {
  const sy = scaleY(height);
  return merge(
    BUBBLES.map(([x, y, scale, filled, tail], index) => {
      const risen = k(index);
      const shown = filled.map((on, slot) => on && risen >= (slot + 1) / 3);
      return bubble(x, lerp(sy(y) + 220, sy(y), risen), scale, shown, tail);
    }),
  );
};

const reelMotion = ({ t, stage, settle }: ReelMotionFrame): Blocks =>
  bubbles(stage, (index) => (settle >= 0.999 ? 1 : Math.max(settle, easeOut(progress(t, 0.15 + index * 0.18, 1.2)))));

// ── Tiles ──

const tile = (cx: number, top: number, w: number, h: number, letter: string | null, edge: number): Blocks => ({
  shapes: [
    rectShape(cx - w / 2, top + edge, w, h, w * 0.18, { fill: solid(letter ? EDGE : "#4338CA") }),
    rectShape(cx - w / 2, top, w, h, w * 0.18, { fill: solid(letter ? AMBER : BUBBLE) }),
  ],
  text: letter
    ? [textLine(letter, cx, top + h / 2, font(900, w * 0.8), INDIGO, { maxWidth: w * 1.4, fitMinPx: undefined })]
    : [],
});

// A made-up board for the picture (never a real puzzle): null = a letter still hidden.
const SAMPLE: readonly (readonly (string | null)[])[] = [
  ["Y", null, "U", "R"],
  ["B", null, "R"],
  [null, "E", "R", null],
];
const SAMPLE_LETTERS = SAMPLE.reduce((sum, word) => sum + word.length, 0);

export const snatchphraseTheme: PromoTheme = {
  background: () => solid(NIGHT),
  backdrop: (stage) => ({ shapes: [...sky(stage).shapes, ...bubbles(stage, () => 1).shapes], text: [] }),
  brand: { color: "rgba(255, 255, 255, 0.6)", gap: { ideal: 40, min: 24 } },
  // The name in tiles, one per letter.
  title: (lines, scale) => {
    const letters = [...lines.join("")];
    const gap = 7 * scale;
    const w = Math.min(88 * scale, (1000 - gap * (letters.length - 1)) / letters.length);
    const h = w * 1.4;
    const edge = 9 * scale;
    const rowW = letters.length * w + (letters.length - 1) * gap;
    return {
      height: h + edge,
      draw: (top) => {
        const tiles = letters.map((letter, index) => tile(540 - rowW / 2 + index * (w + gap) + w / 2, top, w, h, letter, edge));
        return { shapes: tiles.flatMap((part) => part.shapes), text: tiles.flatMap((part) => part.text) };
      },
    };
  },
  when: { timeColor: AMBER },
  art: {
    show: "without-prize",
    row: (scale) => {
      const s = Math.max(0.8, scale);
      const gap = 6 * s;
      const wordGap = 30 * s;
      const w = 62 * s;
      const h = 84 * s;
      const pad = 40 * s;
      const rowW = SAMPLE_LETTERS * w + (SAMPLE_LETTERS - SAMPLE.length) * gap + (SAMPLE.length - 1) * wordGap;
      const height = h + pad * 2;
      return {
        height,
        draw: (top) => {
          let x = 540 - rowW / 2;
          const tiles = SAMPLE.flatMap((word) => {
            const parts = word.map((letter, index) => tile(x + index * (w + gap) + w / 2, top + pad, w, h, letter, 7 * s));
            x += word.length * (w + gap) - gap + wordGap;
            return parts;
          });
          return {
            shapes: [
              rectShape(PRIZE_PANEL_X, top, PRIZE_PANEL_WIDTH, height, 36, { fill: solid(NIGHT), stroke: strokeOf(RIM, 4), ...CARD_SHADOW }),
              ...tiles.flatMap((part) => part.shapes),
            ],
            text: tiles.flatMap((part) => part.text),
          };
        },
      };
    },
  },
  prize: {
    fill: CREAM,
    radius: 30,
    shadowColor: "rgba(0, 0, 0, 0.45)",
    headline: { color: INDIGO, px: 86 },
    how: { color: "#4338CA", weight: 800 },
    layout: { kind: "header", height: 66, fill: AMBER, labelColor: INDIGO },
  },
  venue: { addressColor: "rgba(255, 255, 255, 0.75)", handleColor: AMBER, shadow: { color: "rgba(15, 11, 46, 0.9)", blur: 18 } },
  cta: { fill: AMBER, text: INDIGO, drop: EDGE },
  followColor: "rgba(255, 255, 255, 0.5)",
  reel: { beatBackdrop: sky, motion: reelMotion },
};
