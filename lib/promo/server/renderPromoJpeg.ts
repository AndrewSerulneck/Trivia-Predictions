import "server-only";

import { join } from "node:path";
import { createCanvas, GlobalFonts, loadImage, Path2D as ServerPath2D, type Image as ServerImage } from "@napi-rs/canvas";
import { buildPostLayout } from "@/lib/promo/posts/buildPost";
import { lookSize, makePostReader, type PicturePixels, type ReadPost, type RenderPostInput } from "@/lib/promo/posts/postPictures";
import { drawableWords } from "@/lib/promo/server/drawableWords";
import { PICTURE_FONTS } from "@/lib/socialShare/pictureFonts";
import { paintStoryPicture, prepareStoryPainter } from "@/lib/socialShare/storyCanvas";
import { VENUE_BRAND_BUCKET } from "@/lib/venueBrand";

// Draws a bar's post on the server, for automatic posting (docs/instagram-growth-plan.md Phase C1). The layout and the drawing code
// are the browser's own (buildPost.ts, storyCanvas.ts): only loading pictures, fonts and writing the JPEG differ. Compare the two
// with `npm run posts:preview -- server`.

/** Instagram takes 8 MB; ours are far smaller, so storing and sending them stays cheap. */
export const MAX_JPEG_BYTES = 1_000_000;
/** The browser's quality first; less only for a picture that comes out too big. */
const JPEG_QUALITIES = [92, 84, 76, 66] as const;
const LOAD_LIMIT_MS = 10_000;

// "public/fonts/picture" is written out so the build finds the files and packs them with the function: a function can't read `public`.
const FONT_FOLDER = join(process.cwd(), "public/fonts/picture");

let ready = false;

/** Once per server instance. Throws rather than let a post go out in the wrong typeface. */
const prepareCanvas = (): void => {
  if (ready) return;
  for (const { family, src, weight, stretch } of Object.values(PICTURE_FONTS)) {
    const file = join(FONT_FOLDER, src.slice(src.lastIndexOf("/") + 1));
    if (!GlobalFonts.registerFromPath(file, family, { weight, ...(stretch ? { stretch } : {}) })) {
      throw new Error(`Picture font could not be loaded: ${file}`);
    }
  }
  // storyCanvas.ts draws every sign and window with the browser's Path2D, and leaves them out without it.
  Object.assign(globalThis, { Path2D: ServerPath2D });
  ready = true;
};

/** A bar's or our own picture from the public venue-brand bucket. No other address is ever fetched. */
const fetchStoredPicture = async (src: string): Promise<Buffer> => {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base || !new URL(src).href.startsWith(`${new URL(base).origin}/storage/v1/object/public/${VENUE_BRAND_BUCKET}/`)) {
    throw new Error("Not a stored picture.");
  }
  const response = await fetch(src, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(LOAD_LIMIT_MS) });
  if (!response.ok) throw new Error(`The picture could not be loaded (${response.status}).`);
  return Buffer.from(await response.arrayBuffer());
};

const pixelsOf = (image: ServerImage): PicturePixels => {
  const { width, height } = image;
  if (!(width > 0 && height > 0)) throw new Error("The picture is empty.");
  const { columns, rows } = lookSize(width, height);
  const context = createCanvas(columns, rows).getContext("2d");
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, columns, rows);
  return { data: context.getImageData(0, 0, columns, rows).data, columns, rows, width, height };
};

/**
 * A post (1080×1350) or Story (1080×1920) as a JPEG. A picture that can't be loaded is replaced, as in the browser; `missing` says
 * the bar's own logo or photo was, so the caller can wait and try again. Throws when the bar's name has no letter we can draw.
 */
export const renderPromoJpeg = async (
  post: RenderPostInput,
  fetchPicture: (src: string) => Promise<Buffer> = fetchStoredPicture,
): Promise<{ jpeg: Buffer } & Omit<ReadPost, "input">> => {
  prepareCanvas();
  const words = drawableWords({ subject: post.subject, bar: post.bar });
  if (!words.bar.name) throw new Error("The bar's name can't be drawn.");

  // Each picture is fetched once, though it is read first and drawn later.
  const images = new Map<string, Promise<ServerImage>>();
  const load = (src: string): Promise<ServerImage> => {
    const loading = images.get(src) ?? fetchPicture(src).then((bytes) => loadImage(bytes));
    images.set(src, loading);
    return loading;
  };

  const { input, photo, missing } = await makePostReader(async (src) => pixelsOf(await load(src)))({ ...post, ...words });
  const { spec } = buildPostLayout(input);
  // The server's canvas and images do what the browser's do, but have types of their own.
  const painter = await prepareStoryPainter({ spec, loadImage: (src) => load(src) as unknown as Promise<HTMLImageElement> });
  const canvas = createCanvas(spec.width, spec.height);
  paintStoryPicture(canvas.getContext("2d") as unknown as CanvasRenderingContext2D, painter, spec.effects);

  for (const quality of JPEG_QUALITIES) {
    const jpeg = await canvas.encode("jpeg", quality);
    if (jpeg.length <= MAX_JPEG_BYTES) return { jpeg, photo, missing };
  }
  throw new Error("The picture is too big.");
};
