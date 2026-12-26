import type { PostTheme } from "@/lib/promo/posts/postTypes";
import { brandInk, contrastRatio } from "@/lib/venueBrand";

// A bar's color in each post style (docs/instagram-growth-plan.md Phase B2). Whatever color a bar picks, words stay at 4.5:1.

const READS = 4.5;

const channels = (hex: string): number[] => [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16));

/** `share` of `a`, the rest `b`. */
export const mix = (a: string, b: string, share: number): string => {
  const [from, to] = [channels(a), channels(b)];
  return `#${from.map((value, index) => Math.round(value * share + to[index] * (1 - share)).toString(16).padStart(2, "0")).join("")}`;
};

/** A quieter `ink`: faded towards the ground by up to `share`, but never below 4.5:1. */
export const quiet = (ink: string, ground: string, share: number): string => {
  for (let fade = share; fade > 0; fade -= 0.04) {
    const color = mix(ground, ink, fade);
    if (contrastRatio(color, ground) >= READS) return color;
  }
  return ink;
};

const BLACK = "#000000";
/** The dark laid over the photo in Full Photo. */
export const FULL_SCRIM = "#080504";

/** The dark takes a hint of the bar's color, and the date wears the color when it reads on it. */
export const fullColors = (theme: PostTheme, color: string | null): { accent: string; scrim: string } => {
  if (!color) return { accent: theme.full.accent, scrim: FULL_SCRIM };
  const scrim = mix(color, BLACK, 0.1);
  // The photo still shows a little through the dark, so the color needs some to spare.
  return { accent: contrastRatio(color, scrim) >= 7 ? color : theme.full.accent, scrim };
};

/** `art` is the drawn sign's color on the window, which is `ink`. */
export type BoldColors = PostTheme["bold"] & { quiet: string; onPop: string; art: string };

/** The bar's color fills the picture; everything on it is black or white, whichever reads. */
export const boldColors = (theme: PostTheme, color: string | null): BoldColors => {
  if (!color) {
    const { ground, ink, pop } = theme.bold;
    return { ...theme.bold, quiet: quiet(ink, ground, 0.32), onPop: contrastRatio(ink, pop) >= READS ? ink : ground, art: contrastRatio(pop, ink) >= 3 ? pop : ground };
  }
  const ink = brandInk(color);
  return { ground: color, ink, pop: ink, day: ink, quiet: quiet(ink, color, 0.32), onPop: color, art: color };
};

export type HouseColors = PostTheme["house"] & { quiet: string };

/**
 * The card is always deep with light words. A dark or strong color becomes the card, darkened until the words read; a light one
 * (a yellow, a pale blue) would turn to mud, so it becomes the frame and highlights instead of gold.
 */
export const houseColors = (theme: PostTheme, color: string | null): HouseColors => {
  const { ground, ink, gold } = theme.house;
  const done = (card: string, trim: string): HouseColors => ({ ground: card, ink, gold: trim, quiet: quiet(ink, card, 0.34) });
  if (!color) return done(ground, gold);
  if (contrastRatio(color, ground) >= READS) return done(ground, color);
  for (let share = 1; share > 0; share -= 0.05) {
    const card = mix(color, BLACK, share);
    if (contrastRatio(card, ink) >= 7 && contrastRatio(card, gold) >= READS) return done(card, gold);
  }
  return done(ground, gold);
};
