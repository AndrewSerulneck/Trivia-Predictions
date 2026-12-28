import { renderStoryImage } from "@/lib/socialShare/storyCanvas";
import { buildPostLayout } from "@/lib/promo/posts/buildPost";
import { lookSize, makePostReader, type PicturePixels, type ReadPost, type RenderPostInput } from "@/lib/promo/posts/postPictures";

export type { RenderPostInput } from "@/lib/promo/posts/postPictures";

// Browser-only: draws a bar's post (docs/instagram-growth-plan.md Phase B2) to a JPEG on the partner's own device. Instagram's
// publishing API takes JPEG only. The server's twin is lib/promo/server/renderPromoJpeg.ts.

const JPEG_QUALITY = 0.92;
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

const pixelsOf = async (src: string): Promise<PicturePixels> => {
  const image = await loadPicture(src);
  const { naturalWidth: width, naturalHeight: height } = image;
  const { columns, rows } = lookSize(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = columns;
  canvas.height = rows;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Canvas is unavailable.");
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, columns, rows);
  return { data: context.getImageData(0, 0, columns, rows).data, columns, rows, width, height };
};

/** One reader per page, so each logo is read once. */
export const readPost = makePostReader(pixelsOf);

export const renderPost = async (post: RenderPostInput): Promise<{ blob: Blob } & Omit<ReadPost, "input">> => {
  const { input, photo, missing } = await readPost(post);
  const { spec } = buildPostLayout(input);
  return { blob: await renderStoryImage({ spec, outputType: "image/jpeg", quality: JPEG_QUALITY }), photo, missing };
};
