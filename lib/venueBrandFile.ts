import type { BrandPictureType } from "@/lib/venueBrand";

// What an uploaded file really is, read from its own bytes: its name and declared type are only what the sender claims.

export type PictureFacts = { type: BrandPictureType; width: number; height: number };

const text = (bytes: Uint8Array, at: number, length: number): string => String.fromCharCode(...bytes.subarray(at, at + length));

const png = (bytes: Uint8Array, view: DataView): PictureFacts | null =>
  view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a && text(bytes, 12, 4) === "IHDR"
    ? { type: "image/png", width: view.getUint32(16), height: view.getUint32(20) }
    : null;

const jpeg = (bytes: Uint8Array, view: DataView): PictureFacts | null => {
  if (view.getUint16(0) !== 0xffd8) return null;
  let at = 2;
  while (at + 9 <= bytes.length && bytes[at] === 0xff) {
    const marker = bytes[at + 1];
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    // Start of frame: C0–CF, except the three that are tables.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { type: "image/jpeg", width: view.getUint16(at + 7), height: view.getUint16(at + 5) };
    }
    // Start of scan or end of image before any frame: not a picture we can size.
    if (marker === 0xda || marker === 0xd9) return null;
    at += 2 + view.getUint16(at + 2);
  }
  return null;
};

const webp = (bytes: Uint8Array, view: DataView): PictureFacts | null => {
  if (text(bytes, 0, 4) !== "RIFF" || text(bytes, 8, 4) !== "WEBP") return null;
  const chunk = text(bytes, 12, 4);
  const uint24 = (at: number): number => view.getUint16(at, true) | (bytes[at + 2] << 16);
  if (chunk === "VP8X") return { type: "image/webp", width: uint24(24) + 1, height: uint24(27) + 1 };
  if (chunk === "VP8L" && bytes[20] === 0x2f) {
    const bits = view.getUint32(21, true);
    return { type: "image/webp", width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  if (chunk === "VP8 " && uint24(23) === 0x2a019d) {
    return { type: "image/webp", width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
  }
  return null;
};

/** Null when it isn't a PNG, JPEG or WebP with a size. */
export const readPictureFacts = (bytes: Uint8Array): PictureFacts | null => {
  if (bytes.length < 30) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const facts = png(bytes, view) ?? jpeg(bytes, view) ?? webp(bytes, view);
  return facts && facts.width > 0 && facts.height > 0 ? facts : null;
};
