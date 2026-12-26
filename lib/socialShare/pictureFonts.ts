/**
 * The typefaces drawn INSIDE share pictures and bar posts (docs/instagram-growth-plan.md I28). The website stays Nunito:
 * no screen may name these families, and only the picture code imports this file (tests/picture-fonts-contract.test.ts).
 *
 * Each file is ours, under the SIL Open Font License (its text sits beside it in public/fonts/picture/), and is
 * downloaded the first time a picture that uses it is drawn, never by a page load. A changed file needs a new name:
 * /fonts/* is cached for a year.
 */

export type PictureFontId = "league-gothic" | "archivo" | "archivo-wide" | "abril-fatface" | "fraunces";

interface PictureFontEntry {
  family: string;
  src: string;
  /** The weights the file holds, as a `@font-face` descriptor. */
  weight: string;
  /** A width of the file, as a `@font-face` descriptor, pinned to one value. Safari ignores a width named in a canvas `font`. */
  stretch?: string;
  licence: string;
}

export const PICTURE_FONTS: Record<PictureFontId, PictureFontEntry> = {
  "league-gothic": {
    family: "Hightop Picture League Gothic",
    src: "/fonts/picture/league-gothic-latin-v1.woff2",
    weight: "400",
    licence: "/fonts/picture/league-gothic-OFL-v1.txt",
  },
  archivo: {
    family: "Hightop Picture Archivo",
    src: "/fonts/picture/archivo-latin-v1.woff2",
    weight: "100 900",
    licence: "/fonts/picture/archivo-OFL-v1.txt",
  },
  // The same file as Archivo, at one wider setting (the bars' Bold Color titles).
  "archivo-wide": {
    family: "Hightop Picture Archivo Wide",
    src: "/fonts/picture/archivo-latin-v1.woff2",
    weight: "900",
    stretch: "112%",
    licence: "/fonts/picture/archivo-OFL-v1.txt",
  },
  "abril-fatface": {
    family: "Hightop Picture Abril Fatface",
    src: "/fonts/picture/abril-fatface-latin-v1.woff2",
    weight: "400",
    licence: "/fonts/picture/abril-fatface-OFL-v1.txt",
  },
  fraunces: {
    family: "Hightop Picture Fraunces",
    src: "/fonts/picture/fraunces-latin-v1.woff2",
    weight: "100 900",
    licence: "/fonts/picture/fraunces-OFL-v1.txt",
  },
};

/** A canvas `font` value. */
export const pictureFont = (id: PictureFontId, weight: number, px: number): string =>
  `${weight} ${px}px "${PICTURE_FONTS[id].family}", Arial, sans-serif`;

/** A slow phone draws in the fallback face after this long, rather than never. */
const PICTURE_FONT_WAIT_MS = 8000;

const loading = new Map<string, Promise<void>>();

const loadFace = (entry: PictureFontEntry, faces: FontFaceSet): Promise<void> => {
  const started = loading.get(entry.family);
  if (started) return started;
  const face = new FontFace(entry.family, `url("${entry.src}") format("woff2")`, { weight: entry.weight, ...(entry.stretch ? { stretch: entry.stretch } : {}) });
  const promise = face.load().then(
    (loaded) => {
      faces.add(loaded);
    },
    () => {
      // Offline or blocked: this picture uses the fallback face, and the next one tries again.
      loading.delete(entry.family);
    }
  );
  loading.set(entry.family, promise);
  return promise;
};

/** Downloads the picture typefaces these canvas fonts name, and waits for them. Nothing named = nothing loaded. */
export const loadPictureFonts = async (fonts: readonly string[]): Promise<void> => {
  const faces = typeof document !== "undefined" ? (document as Document & { fonts?: FontFaceSet }).fonts : undefined;
  if (!faces || typeof FontFace === "undefined") return;
  const wanted = Object.values(PICTURE_FONTS).filter((entry) => fonts.some((font) => font.includes(`"${entry.family}"`)));
  if (wanted.length === 0) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, PICTURE_FONT_WAIT_MS);
  });
  await Promise.race([Promise.all(wanted.map((entry) => loadFace(entry, faces))), timeout]);
  clearTimeout(timer);
};

// ── Letter widths ──

/**
 * Advance widths of the characters " " to "~", in hundredths of an em, measured in Chromium from the files above. They
 * let a layout choose its sizes in pure code (and a test check them) with no canvas. Archivo's are its widest weight
 * (900) and Fraunces' weight 600 at 34px (it draws wider letters the smaller it is set), so any other line comes out a
 * little narrower than planned, never wider.
 */
const ADVANCES: Record<PictureFontId, readonly number[]> = {
  "league-gothic": [
    15, 18, 26, 61, 31, 50, 42, 15, 27, 27, 33, 52, 15, 22, 16, 35, 35, 24, 36, 35, 35, 34, 34, 31, 34, 34, 18, 18, 52, 52, 52, 34,
    43, 39, 36, 36, 37, 33, 30, 36, 38, 19, 21, 38, 30, 48, 40, 36, 35, 36, 36, 34, 33, 37, 36, 51, 37, 36, 32, 26, 39, 26, 54, 59,
    50, 32, 30, 30, 32, 30, 23, 35, 31, 16, 17, 30, 16, 47, 31, 30, 30, 30, 24, 30, 23, 31, 29, 44, 30, 30, 30, 34, 17, 34, 60,
  ],
  archivo: [
    18, 33, 50, 66, 61, 100, 89, 28, 39, 39, 41, 66, 33, 33, 33, 31, 67, 67, 67, 67, 67, 67, 67, 67, 67, 67, 33, 33, 66, 66, 66, 61,
    101, 78, 78, 78, 78, 72, 67, 83, 83, 37, 67, 83, 67, 97, 83, 83, 72, 83, 78, 72, 72, 83, 78, 100, 78, 78, 72, 39, 31, 39, 66, 56,
    30, 67, 67, 67, 67, 67, 39, 67, 67, 32, 32, 67, 32, 100, 67, 67, 67, 67, 44, 61, 44, 67, 61, 94, 67, 61, 56, 39, 28, 39, 66,
  ],
  "archivo-wide": [
    24, 37, 55, 72, 68, 108, 98, 31, 39, 39, 42, 71, 36, 38, 36, 31, 74, 70, 74, 74, 74, 74, 74, 71, 75, 74, 36, 36, 71,
    71, 71, 68, 113, 87, 86, 86, 86, 79, 74, 92, 92, 39, 72, 91, 73, 108, 92, 92, 80, 92, 86, 80, 80, 91, 86, 112, 87, 87,
    80, 39, 31, 39, 71, 62, 33, 74, 73, 74, 73, 74, 46, 73, 73, 34, 33, 72, 34, 110, 73, 74, 73, 73, 48, 68, 50, 73, 68,
    106, 75, 68, 62, 39, 29, 39, 71,
  ],
  "abril-fatface": [
    18, 38, 34, 61, 57, 77, 83, 19, 36, 36, 53, 53, 27, 36, 27, 36, 67, 43, 56, 58, 61, 54, 62, 51, 62, 62, 27, 27, 53,
    53, 53, 58, 88, 70, 66, 69, 76, 63, 60, 73, 75, 36, 52, 74, 60, 84, 67, 75, 64, 75, 72, 60, 69, 69, 69, 102, 72, 65,
    62, 33, 36, 33, 56, 50, 50, 55, 59, 49, 59, 52, 39, 53, 62, 32, 32, 62, 32, 89, 62, 55, 59, 59, 50, 44, 40, 61, 54,
    84, 60, 54, 52, 38, 32, 38, 53,
  ],
  fraunces: [
    22, 32, 37, 66, 60, 77, 97, 18, 36, 36, 62, 55, 28, 40, 27, 48, 67, 46, 62, 56, 63, 59, 62, 53, 61, 62, 27, 28, 51,
    55, 51, 53, 90, 73, 71, 70, 79, 66, 61, 76, 85, 40, 50, 79, 63, 92, 77, 79, 69, 80, 75, 61, 69, 75, 71, 105, 73, 69,
    64, 35, 48, 35, 46, 48, 25, 55, 60, 52, 61, 53, 39, 57, 63, 31, 31, 61, 32, 94, 63, 59, 62, 60, 47, 48, 38, 62, 55,
    82, 55, 56, 49, 40, 28, 40, 63,
  ],
};

/** Archivo gets narrower as it gets lighter: its average against weight 900. */
const archivoScale = (weight: number): number => (weight >= 900 ? 1 : weight >= 800 ? 0.955 : weight >= 700 ? 0.93 : weight >= 600 ? 0.91 : 0.89);

/** Punctuation outside the table, at its widest in any of the faces. */
const PUNCTUATION: Record<string, number> = { "·": 38, "–": 56, "…": 107, "“": 56, "”": 56 };

/** A character outside the table (an emoji, another alphabet): assume a wide one. */
const UNKNOWN_ADVANCE = 100;

/** How wide a line is at `px`, in px. Accented letters measure as their plain ones. */
export const measurePictureText = (text: string, id: PictureFontId, weight: number, px: number, letterSpacing = 0): number => {
  const advances = ADVANCES[id];
  let total = 0;
  let letters = 0;
  for (const char of text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2018\u2019]/g, "'")) {
    letters += 1;
    total += PUNCTUATION[char] ?? (advances[char.charCodeAt(0) - 32] ?? UNKNOWN_ADVANCE);
  }
  return (total / 100) * px * (id === "archivo" ? archivoScale(weight) : 1) + letters * letterSpacing;
};

/** Which picture typeface a canvas `font` names, or null for the app's own. */
export const pictureFontOf = (font: string): { id: PictureFontId; weight: number; px: number } | null => {
  const id = (Object.keys(PICTURE_FONTS) as PictureFontId[]).find((key) => font.includes(`"${PICTURE_FONTS[key].family}"`));
  if (!id) return null;
  return { id, weight: Number.parseInt(font, 10) || 400, px: Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? 0) };
};
