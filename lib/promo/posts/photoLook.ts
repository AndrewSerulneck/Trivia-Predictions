import type { Rect } from "@/lib/promo/posts/postTypes";

// How bright a photo is, square by square (docs/instagram-growth-plan.md Phase B2), so Full Photo darkens it only as much as the
// words need: a dim bar room stays as it is, a white plate gets real shade. Pure: browser and server both pass in RGBA pixels.

export type PhotoLook = { width: number; height: number; columns: number; rows: number; /** 0–1, row by row. */ light: readonly number[] };

const COLUMNS = 24;

/** `rgba` is the photo at any small size (`columnsPx` × `rowsPx`); `width` and `height` are its real ones. */
export const readPhotoLook = (rgba: ArrayLike<number>, columnsPx: number, rowsPx: number, width: number, height: number): PhotoLook => {
  const [columns, rows] = [Math.min(COLUMNS, columnsPx), Math.min(COLUMNS, rowsPx)];
  const sums = Array<number>(columns * rows).fill(0);
  const counts = Array<number>(columns * rows).fill(0);
  for (let y = 0; y < rowsPx; y += 1) {
    for (let x = 0; x < columnsPx; x += 1) {
      const at = (y * columnsPx + x) * 4;
      const cell = Math.floor((y * rows) / rowsPx) * columns + Math.floor((x * columns) / columnsPx);
      sums[cell] += Math.sqrt(0.2126 * rgba[at] ** 2 + 0.7152 * rgba[at + 1] ** 2 + 0.0722 * rgba[at + 2] ** 2) / 255;
      counts[cell] += 1;
    }
  }
  return { width, height, columns, rows, light: sums.map((sum, cell) => (counts[cell] ? sum / counts[cell] : 1)) };
};

/** Small highlights are averaged away in a square; allow for them. */
const HIGHLIGHTS = 0.12;

/** The lightest the photo gets inside `area` of the `box` it fills. No look = it may be white. */
export const lightestIn = (look: PhotoLook | undefined, focus: { x: number; y: number }, box: Rect, area: Rect): number => {
  if (!look) return 1;
  const scale = Math.max(box.width / look.width, box.height / look.height);
  const [offsetX, offsetY] = [(look.width * scale - box.width) * focus.x, (look.height * scale - box.height) * focus.y];
  const cellOf = (value: number, size: number, cells: number) => Math.min(cells - 1, Math.max(0, Math.floor((value / (size * scale)) * cells)));
  const [x0, x1] = [area.x, area.x + area.width].map((x) => cellOf(x - box.x + offsetX, look.width, look.columns));
  const [y0, y1] = [area.y, area.y + area.height].map((y) => cellOf(y - box.y + offsetY, look.height, look.rows));
  let lightest = 0;
  for (let row = y0; row <= y1; row += 1) for (let column = x0; column <= x1; column += 1) lightest = Math.max(lightest, look.light[row * look.columns + column]);
  return Math.min(1, lightest + HIGHLIGHTS);
};

/** The lightest grey white words still read on: 4.5:1, with a little to spare. */
const READABLE_GREY = 0.44;

/** How strong a near-black layer must be for white words over something this light. */
export const shadeFor = (light: number): number => Math.max(0, 1 - READABLE_GREY / Math.max(light, 0.01));
