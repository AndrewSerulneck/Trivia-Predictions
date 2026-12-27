import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST_FORMATS, POST_STYLE_IDS } from "@/lib/promo/posts/postTypes";
import type { PostPhotoChoice } from "@/lib/promo/posts/postPhotos";
import type { RenderPostInput } from "@/lib/promo/posts/postPictures";
import { gameSubject } from "@/lib/promo/posts/postWords";
import { PROMO_TEMPLATES, promoTemplateFor } from "@/lib/promo/promoTemplates";
import { drawableText, drawableWords } from "@/lib/promo/server/drawableWords";
import { MAX_JPEG_BYTES, renderPromoJpeg } from "@/lib/promo/server/renderPromoJpeg";
import { measurePictureText, PICTURE_FONTS, pictureFont, type PictureFontId } from "@/lib/socialShare/pictureFonts";
import { STORY_SHARE_SIZES } from "@/lib/socialShare/shareDesigns";

// Drawing a bar's post on the server (docs/instagram-growth-plan.md Phase C1), with the real canvas library. On CI this runs on
// Linux, as the live site does. How close it is to the browser's picture: `npm run posts:preview -- server`.

const png = (color: string, width = 400, height = 300): Buffer => {
  const canvas = createCanvas(width, height);
  const context = canvas.getContext("2d");
  context.fillStyle = color;
  context.fillRect(0, 0, width, height);
  return canvas.toBuffer("image/png");
};
const FILES: Record<string, Buffer> = { "red.png": png("#ff0000"), "logo.png": png("#00ff00", 200, 200) };
const fetchPicture = async (src: string): Promise<Buffer> => {
  if (!FILES[src]) throw new Error("no such picture");
  return FILES[src];
};
const photo = (src: string, own = true): PostPhotoChoice => ({ id: src, own, src, focus: { x: 0.5, y: 0.5 } });
const post: RenderPostInput = {
  format: "post",
  style: "bold-color",
  subject: gameSubject(promoTemplateFor("live_trivia"), { days: "Every Thursday", time: "8 PM" }, []),
  bar: { name: "Joe's", address: null, handle: null },
  color: "#1f6feb",
  logoUrl: null,
  photos: [],
};

const pixelsOf = async (jpeg: Buffer) => {
  const image = await loadImage(jpeg);
  const context = createCanvas(image.width, image.height).getContext("2d");
  context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, image.width, image.height);
  /** The share of the picture near this color. */
  const share = (r: number, g: number, b: number) => {
    let count = 0;
    for (let at = 0; at < data.length; at += 4) if (Math.abs(data[at] - r) + Math.abs(data[at + 1] - g) + Math.abs(data[at + 2] - b) < 60) count += 1;
    return count / (data.length / 4);
  };
  /** The share that is red, however dark or tinted. */
  const reddish = () => {
    let count = 0;
    for (let at = 0; at < data.length; at += 4) if (data[at] > 40 && data[at] > 1.5 * (data[at + 1] + data[at + 2])) count += 1;
    return count / (data.length / 4);
  };
  return { width: image.width, height: image.height, share, reddish };
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("renderPromoJpeg", () => {
  it.each(POST_FORMATS.flatMap((format) => POST_STYLE_IDS.map((style) => ({ format, style }))))("draws a $style $format: a JPEG of the right size, with the photo in it", async ({ format, style }) => {
    const { jpeg, photo: used, missing } = await renderPromoJpeg({ ...post, format, style, photos: [photo("red.png")] }, fetchPicture);
    expect([...jpeg.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
    expect(jpeg.length).toBeLessThanOrEqual(MAX_JPEG_BYTES);
    expect([used?.id, missing]).toEqual(["red.png", false]);
    const { width, height, reddish } = await pixelsOf(jpeg);
    expect({ width, height }).toEqual({ width: STORY_SHARE_SIZES[format].width, height: STORY_SHARE_SIZES[format].height });
    expect(reddish()).toBeGreaterThan(0.1);
  });

  it("draws every game without a photo, each with its own artwork", async () => {
    const drawn = await Promise.all(
      PROMO_TEMPLATES.map(async (game) => (await renderPromoJpeg({ ...post, subject: gameSubject(game, { days: "Every Thursday", time: "8 PM" }, []) }, fetchPicture)).jpeg.toString("base64")),
    );
    expect(new Set(drawn).size).toBe(PROMO_TEMPLATES.length);
  });

  it("draws the signs and windows, which need Path2D", async () => {
    const { share } = await pixelsOf((await renderPromoJpeg(post, fetchPicture)).jpeg);
    // The window is ink (white or black) on the bar's blue; without Path2D the picture is blue but for its words.
    expect(share(255, 255, 255) + share(0, 0, 0)).toBeGreaterThan(0.25);
  });

  it("uses our own typefaces, as wide as the layout plans them", async () => {
    await renderPromoJpeg(post, fetchPicture);
    const context = createCanvas(10, 10).getContext("2d");
    const weights: Record<PictureFontId, number> = { "league-gothic": 400, archivo: 900, "archivo-wide": 900, "abril-fatface": 400, fraunces: 600 };
    const text = "Win a $50 gift card at Joe's";
    for (const id of Object.keys(PICTURE_FONTS) as PictureFontId[]) {
      context.font = pictureFont(id, weights[id], 34);
      const ratio = context.measureText(text).width / measurePictureText(text, id, weights[id], 34);
      expect(ratio, id).toBeGreaterThan(0.95);
      expect(ratio, id).toBeLessThan(1.02);
    }
  });

  it("a lost logo or photo of the bar's never blocks the post, and is reported", async () => {
    const lost = await renderPromoJpeg({ ...post, logoUrl: "gone.png", photos: [photo("gone.jpg"), photo("red.png", false)] }, fetchPicture);
    expect([lost.photo?.id, lost.missing]).toEqual(["red.png", true]);
    expect((await renderPromoJpeg({ ...post, logoUrl: "logo.png", photos: [photo("red.png")] }, fetchPicture)).missing).toBe(false);
  });

  it("fetches each picture once, though it is read and then drawn", async () => {
    const asked = vi.fn(fetchPicture);
    await renderPromoJpeg({ ...post, logoUrl: "logo.png", photos: [photo("red.png")] }, asked);
    expect(asked.mock.calls.map(([src]) => src).sort()).toEqual(["logo.png", "red.png"]);
  });

  it("only ever fetches from the venue-brand bucket", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://ours.supabase.co");
    const fetched = vi.fn(async (_src: string, _options: RequestInit) => new Response(new Uint8Array(FILES["red.png"])));
    vi.stubGlobal("fetch", fetched);
    const bucket = "https://ours.supabase.co/storage/v1/object/public/venue-brand/";
    const refused = ["https://elsewhere.com/a.jpg", "http://169.254.169.254/", `${bucket}../social-media/a.jpg`, "https://ours.supabase.co.evil.com/storage/v1/object/public/venue-brand/a.jpg", "file:///etc/passwd", "red.png"];
    for (const src of refused) expect((await renderPromoJpeg({ ...post, photos: [photo(src)] })).photo, src).toBeNull();
    expect(fetched).not.toHaveBeenCalled();
    expect((await renderPromoJpeg({ ...post, photos: [photo(`${bucket}bar-1/a.png`)] })).photo?.own).toBe(true);
    expect(fetched.mock.calls[0][1]).toMatchObject({ redirect: "error" });
  });

  it("refuses a name with nothing it can draw", async () => {
    await expect(renderPromoJpeg({ ...post, bar: { ...post.bar, name: "🍺" } }, fetchPicture)).rejects.toThrow("name");
  });
});

describe("words a server can draw", () => {
  it("keeps what the typefaces have, turns other accents into plain letters, and leaves emoji out", () => {
    expect(drawableText("Café Peña · “Joe’s” – 8 PM…")).toBe("Café Peña · “Joe’s” – 8 PM…");
    expect(drawableText("Żubrówka Łódź Bar 🍺")).toBe("Zubrówka Lódz Bar");
    expect(drawableText("Cafe\u0301 at 8\u202fPM")).toBe("Café at 8 PM");
    expect(drawableText("Din Tai Fung 鼎泰豐")).toBe("Din Tai Fung");
    expect(drawableText("👩‍🍳 Chef's ❤️ table")).toBe("Chef's table");
  });

  it("reaches every text in a post and changes nothing else", () => {
    expect(drawableWords({ bar: { name: "Joe’s 🍺", address: null }, prizes: [{ headline: "Beer 🍻" }], more: 2 })).toEqual({ bar: { name: "Joe’s", address: null }, prizes: [{ headline: "Beer" }], more: 2 });
  });
});

describe("the canvas library", () => {
  const root = join(__dirname, "..");
  it("is pinned to one version and left out of the bundle", () => {
    expect((JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { dependencies: Record<string, string> }).dependencies["@napi-rs/canvas"]).toMatch(/^\d+\.\d+\.\d+$/);
    expect(readFileSync(join(root, "next.config.ts"), "utf8")).toContain('serverExternalPackages: ["@napi-rs/canvas"]');
  });
});
