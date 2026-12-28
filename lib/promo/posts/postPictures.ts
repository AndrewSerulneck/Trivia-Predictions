import { readLogoLook } from "@/lib/promo/posts/logoLook";
import { readPhotoLook } from "@/lib/promo/posts/photoLook";
import type { PostPhotoChoice } from "@/lib/promo/posts/postPhotos";
import type { PostInput, PostLogo } from "@/lib/promo/posts/postTypes";

// Choosing and reading a post's pictures (docs/instagram-growth-plan.md Phases B2 and C1): the same for the browser
// (postRender.ts) and the server (lib/promo/server/renderPromoJpeg.ts), which differ only in how they load a picture. One that
// can't be loaded never blocks a post (I27): the next photo, the drawn artwork or the bar's name takes its place, and the result
// says which photo was used and whether something of the bar's is missing.

/** Pictures are read this many pixels across: enough to find a logo's edges and where a photo is bright. */
export const LOOK_PX = 128;
/** The chosen photo, then this many more, before the drawn artwork. */
const PHOTO_TRIES = 3;

export type RenderPostInput = Omit<PostInput, "logo" | "photo"> & {
  logoUrl: string | null;
  /** In order of preference (postPhotos.ts); the first that loads is used. */
  photos: readonly PostPhotoChoice[];
};

export type ReadPost = {
  input: PostInput;
  photo: PostPhotoChoice | null;
  /** The bar's own logo, or its own photo that should have been used, couldn't be loaded. */
  missing: boolean;
};

/** A picture shrunk to LOOK_PX on its longest side: RGBA pixels, `columns` × `rows`. `width` and `height` are its real size. */
export type PicturePixels = { data: ArrayLike<number>; columns: number; rows: number; width: number; height: number };

/** The size to shrink a picture to before reading its pixels. */
export const lookSize = (width: number, height: number): { columns: number; rows: number } => {
  const scale = LOOK_PX / Math.max(width, height);
  return { columns: Math.max(1, Math.round(width * scale)), rows: Math.max(1, Math.round(height * scale)) };
};

/** `pixelsOf` loads the picture at an address and reads it; it rejects when the picture can't be used. */
export const makePostReader = (pixelsOf: (src: string) => Promise<PicturePixels>) => {
  const readLogo = async (src: string): Promise<PostLogo> => {
    const { data, columns, rows, width, height } = await pixelsOf(src);
    return { src, width, height, look: readLogoLook(data, columns, rows) };
  };

  const logos = new Map<string, Promise<PostLogo>>();

  /** Each logo is read once per reader; a failed one is tried again next time. */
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
      const pixels = await pixelsOf(photo.src).catch(() => null);
      if (!pixels) continue;
      const { data, columns, rows, width, height } = pixels;
      return { ...photo, look: readPhotoLook(data, columns, rows, width, height) };
    }
    return null;
  };

  /** The post's pictures loaded and looked at: what the layout needs, and which photo won. */
  return async ({ logoUrl, photos, ...rest }: RenderPostInput): Promise<ReadPost> => {
    const [logo, photo] = await Promise.all([logoUrl ? logoFor(logoUrl) : null, firstThatLoads(photos)]);
    const wanted = photos[0];
    const missing = Boolean((logoUrl && !logo) || (wanted?.own && photo?.id !== wanted.id));
    return { input: { ...rest, logo, photo }, photo, missing };
  };
};
