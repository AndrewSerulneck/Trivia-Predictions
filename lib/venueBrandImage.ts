import { BRAND_PICTURE_LIMITS, suggestBrandColor, type BrandPictureKind, type BrandPictureType } from "@/lib/venueBrand";

// The browser's half of a bar's pictures (docs/instagram-growth-plan.md Phase B1): shrink the file before it is sent, and read
// the logo's main color. Redrawing it also drops what a phone hides in a photo, such as where it was taken.

/** The size to send: the longest side fits the limit, never enlarged. */
export const brandPictureSize = (kind: BrandPictureKind, width: number, height: number): { width: number; height: number } => {
  const scale = Math.min(1, BRAND_PICTURE_LIMITS[kind].px / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
};

const draw = (image: HTMLImageElement, width: number, height: number, background?: string): HTMLCanvasElement => {
  const canvas = document.createElement("canvas");
  Object.assign(canvas, { width, height });
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is unavailable.");
  if (background) {
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);
  }
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, width, height);
  return canvas;
};

/** Rejects when the file isn't a picture this browser can open. An `<img>` applies the photo's own rotation. */
export const shrinkBrandPicture = async (file: Blob, kind: BrandPictureKind): Promise<{ blob: Blob; type: BrandPictureType }> => {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw new Error("The picture is empty.");
    const { width, height } = brandPictureSize(kind, image.naturalWidth, image.naturalHeight);
    // A logo may have a see-through background, which only PNG keeps here (Safari can't write WebP).
    const type: BrandPictureType = kind === "photo" || file.type === "image/jpeg" ? "image/jpeg" : "image/png";
    const canvas = draw(image, width, height, type === "image/jpeg" ? "#ffffff" : undefined);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, kind === "photo" ? 0.85 : 0.92));
    if (!blob || blob.type !== type) throw new Error("The picture could not be saved.");
    return { blob, type };
  } finally {
    URL.revokeObjectURL(url);
  }
};

const SAMPLE_PX = 64;

/** The logo's main color; null when it has none or can't be read. `url` must allow our site to read it (storage does). */
export const logoColor = async (url: string): Promise<string | null> => {
  try {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.src = url;
    await image.decode();
    const canvas = draw(image, SAMPLE_PX, SAMPLE_PX);
    return suggestBrandColor(canvas.getContext("2d")!.getImageData(0, 0, SAMPLE_PX, SAMPLE_PX).data);
  } catch {
    return null;
  }
};
