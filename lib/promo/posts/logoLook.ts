import { contrastRatio } from "@/lib/venueBrand";

// What a bar's logo looks like, read from its pixels, so a post can place any logo well (docs/instagram-growth-plan.md Phase B2):
// a dark logo on a dark photo gets a white plate behind it, a logo saved with a white box keeps its box as the plate, and empty
// margins are cut off. Pure: the browser and the server both pass in RGBA pixels.

export type LogoLook = {
  /** The part with something in it, in fractions of the file's size. */
  bounds: { x: number; y: number; width: number; height: number };
  /** The solid color the logo was saved on; null when its background is see-through. */
  background: string | null;
  /** How light its pixels are: the share in each of LIGHTNESS_STEPS steps, dark to light. Adds up to 1. */
  lightness: readonly number[];
  /** A photo, fade or pattern that fills the file to its corners: it is its own background, so it never gets a plate. */
  edgeToEdge?: true;
};

export const LIGHTNESS_STEPS = 16;
/** Two colors this close (per channel) count as the same background. */
const SAME_COLOR = 24;
/** A logo with fewer solid pixels than this in its corners is see-through. */
const SOLID_ALPHA = 200;

const hexOf = (rgb: readonly number[]): string => `#${rgb.map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`;
const greyOfStep = (step: number): string => hexOf(Array(3).fill((step / (LIGHTNESS_STEPS - 1)) * 255) as number[]);

export const FULL_BOUNDS = { x: 0, y: 0, width: 1, height: 1 } as const;

export const readLogoLook = (rgba: ArrayLike<number>, width: number, height: number): LogoLook => {
  const at = (x: number, y: number) => {
    const offset = (y * width + x) * 4;
    return [rgba[offset], rgba[offset + 1], rgba[offset + 2], rgba[offset + 3]] as const;
  };
  const corners = [at(0, 0), at(width - 1, 0), at(0, height - 1), at(width - 1, height - 1)];
  const [first] = corners;
  const near = (a: readonly number[], b: readonly number[]) => [0, 1, 2].every((channel) => Math.abs(a[channel] - b[channel]) <= SAME_COLOR);
  const background = corners.every((corner) => corner[3] >= SOLID_ALPHA && near(corner, first)) ? first : null;
  // Corners that differ but are all solid: nothing to cut, and no plate.
  const edgeToEdge = !background && corners.every((corner) => corner[3] >= SOLID_ALPHA);

  const steps = Array<number>(LIGHTNESS_STEPS).fill(0);
  let count = 0;
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const pixel = at(x, y);
      if (pixel[3] < 128 || (background && near(pixel, background))) continue;
      const [r, g, b] = pixel;
      // Lightness as the eye has it, near enough: the grey this pixel would print as.
      const grey = Math.sqrt(0.2126 * r * r + 0.7152 * g * g + 0.0722 * b * b) / 255;
      steps[Math.min(LIGHTNESS_STEPS - 1, Math.round(grey * (LIGHTNESS_STEPS - 1)))] += 1;
      count += 1;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (count === 0 || edgeToEdge) {
    return {
      bounds: FULL_BOUNDS,
      background: background && hexOf(background.slice(0, 3)),
      lightness: steps.map((n) => (count ? n / count : 0)),
      ...(edgeToEdge ? { edgeToEdge } : {}),
    };
  }
  // One pixel of slack: the picture was read small.
  const [x0, y0] = [Math.max(0, left - 1), Math.max(0, top - 1)];
  const [x1, y1] = [Math.min(width, right + 2), Math.min(height, bottom + 2)];
  return {
    bounds: { x: x0 / width, y: y0 / height, width: (x1 - x0) / width, height: (y1 - y0) / height },
    background: background && hexOf(background.slice(0, 3)),
    lightness: steps.map((n) => n / count),
  };
};

/** Enough of the logo stands out from `surface` to put it there with nothing behind it. */
export const logoReadsOn = (look: LogoLook, surface: string): boolean => {
  const seen = look.lightness.reduce((sum, share, step) => sum + (contrastRatio(greyOfStep(step), surface) >= 3 ? share : 0), 0);
  return seen >= 0.7;
};

const WHITE = "#ffffff";
const INK = "#14110f";

/** The plate a logo needs on `surface`, or null for none. */
export const logoPlate = (look: LogoLook, surface: string): string | null => {
  if (look.edgeToEdge) return null;
  if (look.background) return look.background;
  if (logoReadsOn(look, surface)) return null;
  return logoReadsOn(look, WHITE) || !logoReadsOn(look, INK) ? WHITE : INK;
};
