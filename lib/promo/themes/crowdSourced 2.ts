import type { StoryFill, StoryShapeBlock } from "@/lib/socialShare/contracts";
import {
  circlePath,
  displayWord,
  ellipseGlow,
  font,
  fromBottom,
  linear,
  pathShape,
  polygonPath,
  rectShape,
  solid,
  textLine,
  type Blocks,
} from "@/lib/promo/promoArt";
import { progress } from "@/lib/promo/promoMotion";
import { easeOut, lerp, seededRandom } from "@/lib/promo/promoReel";
import type { PromoTheme, ReelMotionFrame, ThemeStage } from "@/lib/promo/promoThemeTypes";

// Crowd Sourced: the dark wine stage, two spotlights, and the crowd along its edge, some of whom have joined the stage
// (docs/crowd-sourced-plan.md D20, the Venue Home button's look). All of it is ours: §4 says what is never drawn.
// Reel: that share of the crowd runs on from both sides, jumps when the prize is shown, and takes its place.

const WINE = "#22081A";
const LIME = "#BEF264";
const CREAM = "#FFF1C9";
const DARK_LIME = "#1A2E05";

/** One person, standing on (0, 0), about 200 tall at scale 1. `up`: both arms in the air. */
const PERSON = `${circlePath(0, -168, 32)} M -46 120 V -78 C -46 -118 -28 -132 0 -132 C 28 -132 46 -118 46 -78 V 120 Z`;
const ARMS_UP = "M -44 -92 L -86 -190 L -66 -198 L -24 -112 Z M 24 -112 L 66 -198 L 86 -190 L 44 -92 Z";

const person = (x: number, y: number, scale: number, fill: StoryFill, up = false): StoryShapeBlock =>
  pathShape(up ? `${PERSON} ${ARMS_UP}` : PERSON, { fill, transform: { x, y, scale } });

/** The crowd that waits: a row of heads along the bottom edge. Seeded, so every picture is the same. */
const CROWD = (() => {
  const random = seededRandom(100);
  return Array.from({ length: 19 }, (_, index) => ({ x: index * 60, y: 24 * random(), scale: 0.55 + 0.1 * random() }));
})();

/** Who joins the stage: [where they stand (x), how far above the crowd, size, arms up, the side they run in from]. */
const JOINERS: readonly (readonly [number, number, number, boolean, -1 | 1])[] = [
  [70, 70, 0.8, false, -1],
  [185, 40, 0.95, true, -1],
  [300, 78, 0.75, false, -1],
  [780, 78, 0.75, false, 1],
  [895, 40, 0.95, true, 1],
  [1010, 70, 0.8, false, 1],
];

const STEP_S = 0.16;
const RUN_S = 1.1;

const scene = ({ width, height }: ThemeStage): Blocks => {
  const floor = fromBottom(height)(1350);
  const beam = [
    [0, "rgba(255, 241, 201, 0.26)"],
    [1, "rgba(255, 241, 201, 0)"],
  ] as const;
  return {
    shapes: [
      ellipseGlow(width, height, { cx: 0.5, cy: 0.32, rx: 1.1, ry: 0.75 }, [
        [0, "#6B1849"],
        [0.5, "#4A0D2B"],
        [1, WINE],
      ]),
      pathShape(polygonPath([[150, 0], [260, 0], [560, height], [-60, height]]), { fill: linear(0, 0, 0, height, beam) }),
      pathShape(polygonPath([[820, 0], [930, 0], [1140, height], [520, height]]), { fill: linear(0, 0, 0, height, beam) }),
      ...CROWD.map(({ x, y, scale }) => person(x, floor + 40 + y, scale, solid("#55183D"))),
    ],
    text: [],
  };
};

const joiners = (stage: ThemeStage, at: (index: number) => { dx: number; up: boolean; lift: number }): Blocks => {
  // A Post has no empty strip at the bottom: they stand smaller and lower there, clear of the button and the Follow line.
  const tall = stage.safeBottom > 200;
  const [size, floor] = [tall ? 1 : 0.5, fromBottom(stage.height)(tall ? 1410 : 1402)];
  return {
    shapes: JOINERS.map(([x, above, scale, up], index) => {
      const move = at(index);
      return person(x + move.dx, floor - above * size - move.lift, scale * size, solid(index % 3 === 1 ? LIME : CREAM), up || move.up);
    }),
    text: [],
  };
};

/** Each runs on in turn, hopping; everyone jumps at the reveal. Standing still, this is the picture. */
const reelMotion = ({ t, plan, stage, settle }: ReelMotionFrame): Blocks => {
  if (settle >= 0.999) return joiners(stage, () => ({ dx: 0, up: false, lift: 0 }));
  const still = 1 - settle;
  return joiners(stage, (index) => {
    const run = easeOut(progress(t, 0.2 + index * STEP_S, RUN_S));
    const hop = run < 1 ? Math.abs(Math.sin(run * Math.PI * 4)) * 34 : 0;
    const since = plan.prize ? t - plan.prize[0] : -1;
    const jump = since >= 0 ? Math.abs(Math.sin((since + index * 0.07) * Math.PI * 1.6)) * 90 : 0;
    return { dx: lerp(JOINERS[index][4] * 520, 0, run) * still, lift: (hop + jump) * still, up: since >= 0 && settle === 0 };
  });
};

export const crowdSourcedTheme: PromoTheme = {
  background: () => solid(WINE),
  backdrop: (stage) => {
    const standing = joiners(stage, () => ({ dx: 0, up: false, lift: 0 }));
    return { shapes: [...scene(stage).shapes, ...standing.shapes], text: [] };
  },
  brand: { color: "rgba(255, 255, 255, 0.6)", gap: { ideal: 40, min: 24 } },
  title: (lines, scale) => {
    const sizes = lines.length === 1 ? [190] : [214, 176];
    const rows = lines.map((_, index) => Math.round(sizes[Math.min(index, sizes.length - 1)] * scale));
    const heights = rows.map((size) => Math.round(size * 0.95));
    return {
      height: heights.reduce((sum, height) => sum + height, 0),
      draw: (top) => ({
        shapes: [],
        text: lines.flatMap((line, index) => {
          const y = top + heights.slice(0, index).reduce((sum, height) => sum + height, 0) + heights[index] / 2;
          return displayWord(line, y, font(900, rows[index]), index === 0 ? LIME : "#FFF8E7", {
            drop: { color: index === 0 ? "#3F6212" : "#7A1B4A", offset: 8 * scale },
            glow: index === 0 ? { color: "rgba(190, 242, 100, 0.4)", blur: 40 } : undefined,
          });
        }),
      }),
    };
  },
  when: { timeColor: LIME },
  prize: {
    fill: "#FFF8E7",
    radius: 30,
    shadowColor: "rgba(0, 0, 0, 0.45)",
    headline: { color: WINE, px: 86 },
    how: { color: "#7A1B4A", weight: 800 },
    layout: {
      kind: "side",
      width: 190,
      gap: 40,
      pad: 40,
      padY: 38,
      minHeight: 226,
      // Someone who has joined the stage, on lime.
      draw: (x, top, height) => ({
        shapes: [
          rectShape(x + 22, top + 22, 160, height - 44, 24, { fill: solid(LIME) }),
          { ...person(x + 102, top + height - 22, 0.48, solid(DARK_LIME), true), clip: "M -160 -240 H 160 V 0 H -160 Z" },
        ],
        text: [textLine("WIN", x + 102, top + 62, font(900, 54), DARK_LIME, { letterSpacing: 4, maxWidth: 150, fitMinPx: undefined })],
      }),
    },
  },
  venue: { addressColor: "rgba(255, 255, 255, 0.75)", handleColor: LIME, shadow: { color: "rgba(34, 8, 26, 0.9)", blur: 18 } },
  cta: { fill: LIME, text: DARK_LIME, glow: "rgba(190, 242, 100, 0.4)" },
  followColor: "rgba(255, 255, 255, 0.5)",
  reel: { beatBackdrop: scene, motion: reelMotion },
};
