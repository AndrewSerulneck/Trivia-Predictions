/**
 * A photo the player picks on their phone, as the canvas a selfie filter draws from. It is read in the browser and goes
 * nowhere else (docs/instagram-growth-plan.md I6): no upload, no storage, and its file name is never used.
 */

/** The largest picture it has to cover (a Story). A phone's own photo has several times more pixels than are used. */
const COVER_WIDTH = 1080;
const COVER_HEIGHT = 1920;
/** A panorama scaled to cover would still be enormous, and iPhones cap a canvas. */
const MAX_PIXELS = 8_000_000;

/** The size to keep: enough to cover the picture, never enlarged, never over the cap. */
export const chosenPhotoSize = (width: number, height: number): { width: number; height: number } => {
  const scale = Math.min(1, Math.max(COVER_WIDTH / width, COVER_HEIGHT / height), Math.sqrt(MAX_PIXELS / (width * height)));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
};

/** Rejects when the file isn't a picture this browser can open. An `<img>` applies the photo's own rotation. */
export const loadChosenPhoto = async (file: Blob): Promise<HTMLCanvasElement> => {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw new Error("The photo is empty.");
    const canvas = document.createElement("canvas");
    Object.assign(canvas, chosenPhotoSize(image.naturalWidth, image.naturalHeight));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable.");
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
};
