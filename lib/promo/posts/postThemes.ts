import type { PictureFontId } from "@/lib/socialShare/pictureFonts";
import { pictureFont } from "@/lib/socialShare/pictureFonts";
import { emptyBlocks, pathShape, solid, type Blocks } from "@/lib/promo/promoArt";
import type { PostDesignId, PostTheme, Rect } from "@/lib/promo/posts/postTypes";

// Each game's look in the bars' posts (docs/instagram-growth-plan.md Phase B2): colors, one drawn sign and Bold Color's window.
// The styles (styles/) never name a game. A new game = one entry here. Artwork is generic: never a team's, a league's or an
// event's mark (I14).

const n = (value: number): string => String(Math.round(value * 100) / 100);

/** A character as a sign, its capital height `size`, centred on (cx, cy). */
const letterEmblem =
  (letter: string): PostTheme["emblem"] =>
  ({ cx, cy, size, color, face }): Blocks => {
    const cap = 0.7;
    const px = size / cap;
    const weights: Record<PictureFontId, number> = { "league-gothic": 400, archivo: 900, "archivo-wide": 900, "abril-fatface": 400, fraunces: 600 };
    return {
      ...emptyBlocks(),
      text: [
        { text: letter, x: cx, y: cy + size / 2, maxWidth: px * 1.2, font: pictureFont(face, weights[face], Math.round(px)), color, align: "center", baseline: "alphabetic" },
      ],
    };
  };

/** A drawing in its own units, `height` tall and centred on (0, 0), as one shape. */
const drawnEmblem =
  (d: string, height: number): PostTheme["emblem"] =>
  ({ cx, cy, size, color }): Blocks => ({
    ...emptyBlocks(),
    shapes: [pathShape(d, { fill: solid(color), transform: { x: cx, y: cy, scale: size / height } })],
  });

const STAR = "M0 -10 L2.9 -3.4 L10 -2.7 L4.6 2 L6.2 9 L0 5.3 L-6.2 9 L-4.6 2 L-10 -2.7 L-2.9 -3.4 Z";

const plainWindow = ({ x, y, width, height }: Rect): string => `M${n(x)} ${n(y)}H${n(x + width)}V${n(y + height)}H${n(x)}Z`;

const BUBBLE_TAIL = 76;
/** A speech bubble with its tail at the bottom left. */
const speechBubble = ({ x, y, width, height }: Rect): string => {
  const [r, right, bottom] = [44, x + width, y + height - BUBBLE_TAIL];
  return (
    `M${n(x + r)} ${n(y)}H${n(right - r)}A${r} ${r} 0 0 1 ${n(right)} ${n(y + r)}V${n(bottom - r)}A${r} ${r} 0 0 1 ${n(right - r)} ${n(bottom)}` +
    `H${n(x + 430)}L${n(x + 290)} ${n(y + height)}V${n(bottom)}H${n(x + r)}A${r} ${r} 0 0 1 ${n(x)} ${n(bottom - r)}V${n(y + r)}A${r} ${r} 0 0 1 ${n(x + r)} ${n(y)}Z`
  );
};

/** B3 adds the other games; until then `hasPostDesign` says which can be drawn. */
const POST_THEMES: Partial<Record<PostDesignId, PostTheme>> = {
  live_trivia: {
    full: { accent: "#ffcf5c", glow: "#2a1244", ground: "#0c0618" },
    bold: { ground: "#ff5a36", ink: "#1b0d3f", pop: "#fff4e2", day: "#1b0d3f" },
    house: { ground: "#123524", ink: "#f3e7c9", gold: "#e9b949" },
    emblem: letterEmblem("?"),
    window: speechBubble,
    windowBody: ({ height }) => height - BUBBLE_TAIL,
  },
  whats_on: {
    full: { accent: "#ffcf5c", glow: "#4a1d12", ground: "#140705" },
    bold: { ground: "#ffc531", ink: "#191512", pop: "#fff7e0", day: "#a3190a" },
    house: { ground: "#5a1420", ink: "#f6e6cd", gold: "#eab65a" },
    emblem: drawnEmblem(STAR, 19),
    window: plainWindow,
  },
};

export const POST_DESIGN_IDS = Object.keys(POST_THEMES) as PostDesignId[];

export const hasPostDesign = (design: PostDesignId): boolean => design in POST_THEMES;

export const postThemeFor = (design: PostDesignId): PostTheme => {
  const theme = POST_THEMES[design];
  if (!theme) throw new Error(`No post design for ${design}.`);
  return theme;
};
