import type { StoryTextBlock } from "./contracts";
import { measurePictureText, pictureFont, type PictureFontId } from "./pictureFonts";

/**
 * Words that always fit, for the victory selfie (selfieFilters.ts) and the bars' posts (lib/promo/posts/). Sizes are chosen in
 * pure code from the letter widths in pictureFonts.ts, so a test, a browser and a server all lay a picture out the same way.
 */

/** The smallest text on a shared picture: 12px on a phone that shows it 390px wide. */
export const PICTURE_TEXT_FLOOR_PX = 34;

export interface TextStyle {
  id: PictureFontId;
  weight: number;
  color: string;
  /** Letter spacing, in em. */
  tracking?: number;
  /** Line height, in em. */
  leading: number;
  opacity?: number;
  shadow?: { color: string; blur: number };
}

/** Cap height of the picture faces, in em: capitals are centred on their line by it. */
const CAP_HEIGHT: Record<PictureFontId, number> = { "league-gothic": 0.735, archivo: 0.687, "archivo-wide": 0.687, "abril-fatface": 0.7, fraunces: 0.7 };

/** Real letters may set a hair wider than the widths table (kerning, rounding). */
const FIT_SAFETY = 1.02;

export const widthOf = (text: string, style: TextStyle, px: number): number =>
  measurePictureText(text, style.id, style.weight, px, (style.tracking ?? 0) * px) * FIT_SAFETY;

/** Breaks words exactly as the renderer does (storyCanvas.ts `wrapWords`). */
export const linesAt = (text: string, style: TextStyle, px: number, width: number): string[] => {
  const lines: string[] = [];
  let current = "";
  for (const word of text.trim().split(/\s+/)) {
    const next = current ? `${current} ${word}` : word;
    if (!current || widthOf(next, style, px) <= width) current = next;
    else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
};

/** "On up to `lines` lines, from `from` px down to `to`." */
export interface FitStep {
  lines: number;
  from: number;
  to: number;
}

export interface FittedText {
  text: string;
  style: TextStyle;
  px: number;
  lines: number;
  width: number;
  height: number;
}

/** The largest setting that fits, trying each step in turn. Past the last one the renderer cuts the text with "...". */
export const fit = (text: string, style: TextStyle, width: number, steps: readonly FitStep[], maxHeight = Infinity): FittedText => {
  const at = (px: number, lines: number): FittedText => ({ text, style, px, lines, width, height: px * style.leading * lines });
  for (const step of steps) {
    for (let px = step.from; px >= step.to; px -= 1) {
      const lines = linesAt(text, style, px, width);
      if (lines.length > step.lines || lines.some((line) => widthOf(line, style, px) > width)) continue;
      const fitted = at(px, lines.length);
      if (fitted.height <= maxHeight) return fitted;
    }
  }
  const last = steps[steps.length - 1];
  return at(last.to, last.lines);
};

/** Sets fitted text with its first line's box starting at `top`. `x` is its left edge, its middle or its right edge, by `align`. */
export const setText = (fitted: FittedText, x: number, top: number, align: "left" | "center" | "right" = "left"): StoryTextBlock => {
  const { style, px } = fitted;
  const lineHeight = px * style.leading;
  return {
    text: fitted.text,
    x,
    y: top + lineHeight / 2 + (px * CAP_HEIGHT[style.id]) / 2,
    maxWidth: fitted.width,
    font: pictureFont(style.id, style.weight, px),
    fitMinPx: PICTURE_TEXT_FLOOR_PX,
    lineHeight,
    maxLines: fitted.lines,
    color: style.color,
    align,
    baseline: "alphabetic",
    ...(style.tracking ? { letterSpacing: style.tracking * px } : {}),
    ...(style.opacity != null ? { opacity: style.opacity } : {}),
    ...(style.shadow ? { shadowColor: style.shadow.color, shadowBlur: style.shadow.blur } : {}),
  };
};

/** A title that says where its line breaks go keeps them, all lines at one size; any other wraps where it fits. */
export const fitTitle = (title: string, style: TextStyle, width: number, steps: readonly FitStep[], maxHeight: number): FittedText[] => {
  const lines = title.split("\n");
  if (lines.length === 1) return [fit(title, style, width, steps, maxHeight)];
  const [{ from }, { to }] = [steps[0], steps[steps.length - 1]];
  const fitted = lines.map((line) => fit(line, style, width, [{ lines: 1, from, to }], maxHeight / lines.length));
  const px = Math.min(...fitted.map((line) => line.px));
  return fitted.map((line) => ({ ...line, px, height: px * style.leading }));
};

export const heightOf = (texts: readonly FittedText[]): number => texts.reduce((sum, { height }) => sum + height, 0);

/** Stacks fitted texts, each right under the last. */
export const stack = (texts: readonly FittedText[], x: number, top: number, align: "left" | "center" | "right" = "left"): StoryTextBlock[] => {
  let y = top;
  return texts.map((fitted) => {
    const block = setText(fitted, x, y, align);
    y += fitted.height;
    return block;
  });
};

/** The same number of lines, broken so the longest is as short as it can be: no word left alone at the end. */
const evenLines = (text: string, style: TextStyle, px: number, count: number): string[] => {
  const words = text.trim().split(/\s+/);
  const best = (from: number, lines: number): { lines: string[]; widest: number } => {
    const rest = words.slice(from).join(" ");
    if (lines === 1 || from >= words.length - 1) return { lines: [rest], widest: widthOf(rest, style, px) };
    let found: { lines: string[]; widest: number } | null = null;
    for (let end = from + 1; end <= words.length - lines + 1; end += 1) {
      const line = words.slice(from, end).join(" ");
      const tail = best(end, lines - 1);
      const widest = Math.max(widthOf(line, style, px), tail.widest);
      if (!found || widest < found.widest) found = { lines: [line, ...tail.lines], widest };
    }
    return found ?? { lines: [rest], widest: widthOf(rest, style, px) };
  };
  return best(0, count).lines;
};

/**
 * Fitted text as one text per line, with even line breaks. The renderer then has nothing left to wrap: letters set a hair
 * narrower than planned can't pull a word up and leave an empty line.
 */
export const splitLines = (fitted: FittedText): FittedText[] => {
  if (fitted.lines === 1) return [fitted];
  return evenLines(fitted.text, fitted.style, fitted.px, fitted.lines).map((text) => ({ ...fitted, text, lines: 1, height: fitted.px * fitted.style.leading }));
};
