import type { StoryRenderSpec, StoryShapeBlock } from "@/lib/socialShare/contracts";
import type { PictureFontId } from "@/lib/socialShare/pictureFonts";
import type { Blocks } from "@/lib/promo/promoArt";
import type { LogoLook } from "@/lib/promo/posts/logoLook";
import type { PhotoLook } from "@/lib/promo/posts/photoLook";
import type { PromoPrize } from "@/lib/promo/promoPrizes";
import type { PromoWhen } from "@/lib/promo/promoSubjects";
import type { PromoGameId } from "@/lib/promo/promoTemplates";

// The bars' posts (docs/instagram-growth-plan.md Phase B2). A post = a style (I25) + the game's theme + the bar's brand. The bar
// and the game lead; Hightop is one small line. Everything here is plain data in, a StoryRenderSpec out, with no canvas, so the
// browser and the server draw the same picture.

export type PostFormat = "post" | "story";
export const POST_FORMATS: readonly PostFormat[] = ["post", "story"];

export type PostStyleId = "full-photo" | "bold-color" | "house-card";
export const POST_STYLE_IDS: readonly PostStyleId[] = ["full-photo", "bold-color", "house-card"];

/** Share to social's games, and the three it never had (postGames.ts). */
export type PostGameId = PromoGameId | "speed_trivia" | "prop_bingo" | "fantasy";

/** What a post is about: one game, or the list of what's on. */
export type PostDesignId = PostGameId | "whats_on";

/** `focus` is the part to keep in view, 0–1 from the left and the top. Without a `look` the photo is taken to be white. */
export type PostPhoto = { src: string; focus: { x: number; y: number }; look?: PhotoLook };

export type PostLogo = { src: string; width: number; height: number; look: LogoLook };

export type PostPrize = Pick<PromoPrize, "headline" | "inSentence" | "howToWin">;

/** One line of "What's on": "Thu", "Live Trivia", "8 PM". */
export type PostRow = { day: string; name: string; time: string | null };

export type GameSubject = {
  design: PostGameId;
  /** The game's name on one or two lines, as it is written on screen: ["Live", "Trivia"]. */
  title: readonly string[];
  when: PromoWhen;
  prizes: readonly PostPrize[];
};
export type WhatsOnSubject = {
  design: "whats_on";
  /** ["What's on", "this week"] */
  title: readonly string[];
  rows: readonly PostRow[];
  /** Games that didn't fit in `rows`. */
  more: number;
};
export type PostSubject = GameSubject | WhatsOnSubject;

export type PostBar = {
  name: string;
  /** One line, "1010 Pacific St · Brooklyn, NY". */
  address: string | null;
  /** Without "@". */
  handle: string | null;
};

export type PostInput = {
  format: PostFormat;
  style: PostStyleId;
  subject: PostSubject;
  bar: PostBar;
  /** The bar's color ("#1f6feb"), or null for the design's own colors. */
  color: string | null;
  /** Null: the bar's name, set in type, takes its place. */
  logo: PostLogo | null;
  /** Null (no photo could be loaded): the design draws its own artwork instead. */
  photo: PostPhoto | null;
};

export type Rect = { x: number; y: number; width: number; height: number };

/** The picture's size. Words and logo stay between `top` and `bottom`: Instagram covers the rest of a Story. */
export type PostFrame = { width: number; height: number; top: number; bottom: number };

/** A game's look in the three styles. Colors are hex, and every pair that carries words reads at 4.5:1 or more (tested). */
export type PostTheme = {
  /** Full Photo: the date's color, and the two background colors behind the drawn artwork. */
  full: { accent: string; glow: string; ground: string };
  /** Bold Color: `pop` is the prize label's color (words on it are `ink`, or `ground` where that reads better); `day` the days in a "What's on" list. */
  bold: { ground: string; ink: string; pop: string; day: string };
  /** House Card: `gold` is the frame, the prize and the days. */
  house: { ground: string; ink: string; gold: string };
  /** The game's drawn sign, `size` tall and centred on (cx, cy), in `color` with `cut` for its inner lines. */
  emblem: (at: { cx: number; cy: number; size: number; color: string; cut: string; face: PictureFontId }) => Blocks;
  /** Bold Color's window: path data filling `rect`. The photo, or the emblem, sits in it. */
  window: (rect: Rect) => string;
  /** How much of the window's height the emblem is centred in (a speech bubble's tail isn't part of it). Default 1. */
  windowBody?: (rect: Rect) => number;
  /** The sign to draw in the window, when the window's own shape already says half of it. Default `emblem`. */
  windowEmblem?: PostTheme["emblem"];
};

export type PostStyleInput = {
  frame: PostFrame;
  subject: PostSubject;
  bar: PostBar;
  color: string | null;
  logo: PostLogo | null;
  photo: PostPhoto | null;
  theme: PostTheme;
};

/** A style's blocks. `picture` is where the photo or the artwork can be seen, free of words. */
export type PostStyleOutput = Pick<StoryRenderSpec, "background" | "underlay" | "images" | "textBlocks"> & {
  shapes: StoryShapeBlock[];
  picture: Rect;
};

export type PostStyle = (input: PostStyleInput) => PostStyleOutput;
