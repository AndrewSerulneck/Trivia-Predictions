import { renderStoryImage } from "@/lib/socialShare/storyCanvas";
import { buildPostLayout } from "@/lib/promo/posts/buildPost";
import { readLogoLook } from "@/lib/promo/posts/logoLook";
import { readPhotoLook } from "@/lib/promo/posts/photoLook";
import type { PostPhotoChoice } from "@/lib/promo/posts/postPhotos";
import type { PostInput, PostLogo } from "@/lib/promo/posts/postTypes";

// Browser-only: draws a bar's post (docs/instagram-growth-plan.md Phase B2) to a JPEG on the partner's own device. Instagram's
// publishing API takes JPEG only. A picture that can't be loaded never blocks a post (I27): the next photo, the drawn artwork or
// the bar's name takes its place, and the result says which photo was used and whether something of the bar's is missing.

const JPEG_QUALITY = 0.92;
/** Pictures are read this many pixels across: enough to find a logo's edges and where a photo is bright. */
const LOOK_PX = 128;
/** The chosen photo, then this many more, before the drawn artwork. */
const PHOTO_TRIES = 3;
/** A picture that hasn't arrived by now is given up on: posts are drawn one after another, so a stuck one would hold up all three. */
const LOAD_LIMIT_MS = 10_000;

/** `crossOrigin`, always: without it the browser may keep a copy the canvas isn't allowed to export. */
const loadPicture = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    const timer = setTimeout(() => {
      image.onload = image.onerror = null;
      // Stops the download, so trying again starts a new one instead of waiting on this one.
      image.src = "";
      reject(new Error("The picture took too long."));
    }, LOAD_LIMIT_MS);
    image.onload = () => {
      clearTimeout(timer);
      if (image.naturalWidth > 0 && image.naturalHeight > 0) resolve(image);
      else reject(new Error("The picture is empty."));
    };
    image.onerror = () => {
      clearTimeout(timer);
      reject(new Error("The picture could not be loaded."));
    };
    image.src = src;
  });

/** The picture's pixels, shrunk to LOOK_PX on its longest side. */
const readPixels = (image: HTMLImageElement) => {
  const { naturalWidth: width, naturalHeight: height } = image;
  const scale = LOOK_PX / Math.max(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Canvas is unavailable.");
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  return { data, columns: canvas.width, rows: canvas.height, width, height };
};

const readLogo = async (src: string): Promise<PostLogo> => {
  const { data, columns, rows, width, height } = readPixels(await loadPicture(src));
  return { src, width, height, look: readLogoLook(data, columns, rows) };
};

const logos = new Map<string, Promise<PostLogo>>();

/** Each logo is read once per page; a failed one is tried again next time. */
const logoFor = (src: string): Promise<PostLogo | null> => {
  const reading = logos.get(src) ?? readLogo(src);
  logos.set(src, reading);
  return reading.catch(() => {
    logos.delete(src);
    return null;
  });
};

const firstThatLoads = async (photos: readonly PostPhotoChoice[]): Promise<PostPhotoChoice | null> => {
  for (const photo of photos.slice(0, PHOTO_TRIES)) {
    const image = await loadPicture(photo.src).catch(() => null);
    if (!image) continue;
    const { data, columns, rows, width, height } = readPixels(image);
    return { ...photo, look: readPhotoLook(data, columns, rows, width, height) };
  }
  return null;
};

export type RenderPostInput = Omit<PostInput, "logo" | "photo"> & {
  logoUrl: string | null;
  /** In order of preference (postPhotos.ts); the first that loads is used. */
  photos: readonly PostPhotoChoice[];
};

type ReadPost = {
  input: PostInput;
  photo: PostPhotoChoice | null;
  /** The bar's own logo, or its own photo that should have been used, couldn't be loaded. */
  missing: boolean;
};

/** The post's pictures loaded and looked at: what the layout needs, and which photo won. */
export const readPost = async ({ logoUrl, photos, ...rest }: RenderPostInput): Promise<ReadPost> => {
  const [logo, photo] = await Promise.all([logoUrl ? logoFor(logoUrl) : null, firstThatLoads(photos)]);
  const wanted = photos[0];
  const missing = Boolean((logoUrl && !logo) || (wanted?.own && photo?.id !== wanted.id));
  return { input: { ...rest, logo, photo }, photo, missing };
};

export const renderPost = async (post: RenderPostInput): Promise<{ blob: Blob } & Omit<ReadPost, "input">> => {
  const { input, photo, missing } = await readPost(post);
  const { spec } = buildPostLayout(input);
  return { blob: await renderStoryImage({ spec, outputType: "image/jpeg", quality: JPEG_QUALITY }), photo, missing };
};
