// A bar's own logo, photos and color for the posts it shares (docs/instagram-growth-plan.md Phase B1). The rules and words
// both sides use. Server: lib/venueBrandStore.ts. Browser: lib/venueBrandClient.ts.

export const VENUE_BRAND_BUCKET = "venue-brand";
export const MAX_BRAND_PHOTOS = 3;

export type BrandPictureKind = "logo" | "photo";
export type BrandPictureType = "image/png" | "image/jpeg" | "image/webp";

/** Longest side, in pixels, and the largest file. The browser shrinks to this; the server refuses anything over it. */
export const BRAND_PICTURE_LIMITS: Record<BrandPictureKind, { px: number; bytes: number }> = {
  logo: { px: 512, bytes: 1_572_864 },
  photo: { px: 1600, bytes: 3_145_728 },
};

export const BRAND_PICTURE_EXTENSIONS: Record<BrandPictureType, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};
export const BRAND_PICTURE_ACCEPT = Object.keys(BRAND_PICTURE_EXTENSIONS).join(",");

export const isBrandPictureType = (value: unknown): value is BrandPictureType =>
  typeof value === "string" && Object.hasOwn(BRAND_PICTURE_EXTENSIONS, value);
export const isBrandPictureKind = (value: unknown): value is BrandPictureKind => value === "logo" || value === "photo";

export type BrandPicture = { path: string; url: string };
export type VenueBrand = { logo: BrandPicture | null; photos: BrandPicture[]; color: string | null };

export type VenueBrandChange =
  | { type: "add"; kind: BrandPictureKind; path: string }
  | { type: "remove"; path: string }
  | { type: "color"; color: string | null };

const FILE_NAME = /^(logo|photo)-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(png|jpg|webp)$/;

/** The type a path promises, or null when it isn't one of this venue's own files of that kind. */
export const brandPathType = (venueId: string, kind: BrandPictureKind, path: string): BrandPictureType | null => {
  if (!venueId || !path.startsWith(`${venueId}/`)) return null;
  const match = FILE_NAME.exec(path.slice(venueId.length + 1));
  if (!match || match[1] !== kind) return null;
  return (Object.keys(BRAND_PICTURE_EXTENSIONS) as BrandPictureType[]).find((type) => BRAND_PICTURE_EXTENSIONS[type] === match[2]) ?? null;
};

// ── Color ────────────────────────────────────────────────────────────────────────────────

const HEX_COLOR = /^#[0-9a-f]{6}$/;

/** "#1F6FEB" → "#1f6feb"; anything else → null. */
export const parseBrandColor = (value: unknown): string | null => {
  const text = typeof value === "string" ? value.trim().toLowerCase() : "";
  return HEX_COLOR.test(text) ? text : null;
};

const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const contrastRatio = (a: string, b: string): number => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

/**
 * The text color to use on a bar's color: white where it reads (≥ 4.5:1), else black. One of the two always does. It must be
 * pure black: a softer one falls under 4.5 on mid-tones.
 */
export const brandInk = (color: string): "#ffffff" | "#000000" => (contrastRatio(color, "#ffffff") >= 4.5 ? "#ffffff" : "#000000");

const HUE_BINS = 24;
/** Less of the logo than this in color, and it is a black, white or grey logo. */
const MIN_COLORED_SHARE = 0.02;

/** The logo's main color, from its pixels (RGBA). Null for a black, white or grey logo. */
export const suggestBrandColor = (rgba: ArrayLike<number>): string | null => {
  const bins = Array.from({ length: HUE_BINS }, () => ({ weight: 0, r: 0, g: 0, b: 0 }));
  let opaque = 0;
  let colored = 0;
  for (let at = 0; at + 3 < rgba.length; at += 4) {
    if (rgba[at + 3] < 128) continue;
    opaque += 1;
    const [r, g, b] = [rgba[at], rgba[at + 1], rgba[at + 2]];
    const max = Math.max(r, g, b);
    const spread = max - Math.min(r, g, b);
    // Near black, or too grey to be a color (a pale tint counts as grey).
    if (max < 40 || spread / max < 0.25) continue;
    colored += 1;
    const sector = max === r ? ((g - b) / spread + 6) % 6 : max === g ? (b - r) / spread + 2 : (r - g) / spread + 4;
    const bin = bins[Math.round((sector / 6) * HUE_BINS) % HUE_BINS];
    // A vivid pixel says more about the brand than a dull one.
    const weight = spread / 255;
    bin.weight += weight;
    bin.r += r * weight;
    bin.g += g * weight;
    bin.b += b * weight;
  }
  if (!opaque || colored / opaque < MIN_COLORED_SHARE) return null;
  const top = bins.reduce((best, bin) => (bin.weight > best.weight ? bin : best));
  const hex = (sum: number): string => Math.round(sum / top.weight).toString(16).padStart(2, "0");
  return `#${hex(top.r)}${hex(top.g)}${hex(top.b)}`;
};

// ── Words ────────────────────────────────────────────────────────────────────────────────

export const VENUE_BRAND_COPY = {
  heading: "Your brand",
  logo: "Logo",
  photos: "Photos",
  color: "Color",
  addLogo: "Add logo",
  addPhoto: "Add photo",
  change: "Change",
  remove: "Remove",
  adding: "Adding…",
  pickColor: "Pick a color",
  logoColor: "Use your logo’s color",
  save: "Save",
  saved: "Saved.",
  addYours: "Add yours",
  dismiss: "Dismiss",
  retry: "Try again",
  loadFailed: "Couldn’t load your brand.",
  saveFailed: "Couldn’t save. Try again.",
  uploadFailed: "Couldn’t add that picture. Try again.",
  cantOpen: "Couldn’t open that picture. Try a JPG or PNG.",
  photosFull: "Remove a photo first.",
  tooMany: "Too many uploads. Try again in an hour.",
} as const;

/** The line beside a finished post (I27), naming only what is missing. Null once the bar has both. */
export const brandNudge = (brand: VenueBrand): string | null => {
  const noPhotos = brand.photos.length === 0;
  if (brand.logo && !noPhotos) return null;
  if (brand.logo) return "Your photos make better posts.";
  return noPhotos ? "Your logo and photos make better posts." : "Your logo makes better posts.";
};
