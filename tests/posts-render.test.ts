import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderPost } from "@/lib/promo/posts/postRender";
import type { PostPhotoChoice } from "@/lib/promo/posts/postPhotos";
import { gameSubject } from "@/lib/promo/posts/postWords";
import { promoTemplateFor } from "@/lib/promo/promoTemplates";
import { coverPart, renderStoryImage } from "@/lib/socialShare/storyCanvas";

// Drawing a bar's post in the browser (docs/instagram-growth-plan.md I27, Phase B2): a picture that won't load never blocks it,
// and the renderer's new picture options (cover, crop, clip, underlay).

type Call = { what: string; args: unknown[] };
let calls: Call[];
let broken: Set<string>;
let loads: string[];
/** Addresses that never answer. */
let stuck: Set<string>;

class FakeImage {
  crossOrigin = "";
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  naturalWidth = 400;
  naturalHeight = 200;
  width = 400;
  height = 200;
  private url = "";
  set src(value: string) {
    this.url = value;
    loads.push(value);
    if (stuck.has(value)) return;
    queueMicrotask(() => (broken.has(value) ? this.onerror?.() : this.onload?.()));
  }
  get src() {
    return this.url;
  }
}

const makeContext = () => {
  const target: Record<string, unknown> = {
    getImageData: (_x: number, _y: number, width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4).fill(255) }),
    measureText: () => ({ width: 10 }),
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
  };
  return new Proxy(target, {
    get: (object, key: string) => object[key] ?? ((...args: unknown[]) => void calls.push({ what: key, args })),
    set: (object, key: string, value) => {
      object[key] = value;
      return true;
    },
  });
};

beforeEach(() => {
  [calls, broken, loads, stuck] = [[], new Set(), [], new Set()];
  vi.stubGlobal("Image", FakeImage);
  vi.stubGlobal("Path2D", class { constructor(public d: string) {} });
  vi.stubGlobal("document", {
    createElement: () => {
      const context = makeContext();
      return { width: 0, height: 0, getContext: () => context, toBlob: (done: BlobCallback, type?: string) => done(new Blob(["picture"], { type })) };
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

const photo = (id: string): PostPhotoChoice => ({ id, own: true, src: `${id}.jpg`, focus: { x: 0.5, y: 0.5 } });
const post = {
  format: "post" as const,
  style: "bold-color" as const,
  subject: gameSubject(promoTemplateFor("live_trivia"), { days: "Every Thursday", time: "8 PM" }, []),
  bar: { name: "Joe's", address: null, handle: null },
  color: null,
};
const words = () => calls.filter(({ what }) => what === "fillText").map(({ args }) => args[0]);

describe("renderPost", () => {
  it("is a JPEG, and says which photo it used", async () => {
    const { blob, photo: used } = await renderPost({ ...post, logoUrl: null, photos: [photo("a1"), photo("a2")] });
    expect(blob.type).toBe("image/jpeg");
    expect(used?.id).toBe("a1");
  });

  it("uses the next photo when one won't load", async () => {
    broken.add("b1.jpg");
    expect((await renderPost({ ...post, logoUrl: null, photos: [photo("b1"), photo("b2")] })).photo?.id).toBe("b2");
  });

  it("draws the game's own artwork when no photo loads, after three tries", async () => {
    for (const id of ["c1", "c2", "c3", "c4"]) broken.add(`${id}.jpg`);
    const { photo: used } = await renderPost({ ...post, logoUrl: null, photos: ["c1", "c2", "c3", "c4"].map(photo) });
    expect(used).toBeNull();
    expect(loads).toEqual(["c1.jpg", "c2.jpg", "c3.jpg"]);
    expect(words()).toContain("?");
  });

  it("sets the bar's name when its logo won't load, and tries the logo again next time", async () => {
    broken.add("logo.png");
    expect((await renderPost({ ...post, style: "full-photo", logoUrl: "logo.png", photos: [photo("d1")] })).missing).toBe(true);
    expect(words()).toContain("JOE’S");
    broken.clear();
    calls = [];
    expect((await renderPost({ ...post, style: "full-photo", logoUrl: "logo.png", photos: [photo("d1")] })).missing).toBe(false);
    expect(words()).not.toContain("JOE’S");
  });

  it("says when the bar's own photo is missing, never when one of ours is (F12)", async () => {
    broken.add("e1.jpg");
    const ours = (id: string) => ({ ...photo(id), own: false });
    expect((await renderPost({ ...post, logoUrl: null, photos: [photo("e1"), ours("e2")] })).missing).toBe(true);
    expect((await renderPost({ ...post, logoUrl: null, photos: [ours("e1"), ours("e2")] })).missing).toBe(false);
    expect((await renderPost({ ...post, logoUrl: null, photos: [] })).missing).toBe(false);
  });

  it("gives up on a picture that never answers after 10 seconds, and uses the next (F14)", async () => {
    vi.useFakeTimers();
    try {
      stuck.add("f1.jpg").add("stuck-logo.png");
      let done: Awaited<ReturnType<typeof renderPost>> | null = null;
      void renderPost({ ...post, logoUrl: "stuck-logo.png", photos: [photo("f1"), photo("f2")] }).then((result) => (done = result));
      await vi.advanceTimersByTimeAsync(9_900);
      expect(done).toBeNull();
      await vi.advanceTimersByTimeAsync(200);
      expect(done).toMatchObject({ photo: { id: "f2" }, missing: true });
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("picture options", () => {
  it("cover fills the box and keeps the focus in view", () => {
    expect(coverPart(400, 200, { width: 100, height: 100 }, { x: 0, y: 0.5 })).toEqual({ x: 0, y: 0, width: 200, height: 200 });
    expect(coverPart(400, 200, { width: 100, height: 100 }, { x: 1, y: 0.5 })).toMatchObject({ x: 200, width: 200 });
  });

  it("draws the underlay clipped, under the shapes, and a logo cropped, over them", async () => {
    const box = { x: 0, y: 0, width: 100, height: 100 };
    await renderStoryImage({
      spec: {
        width: 200,
        height: 200,
        mirrorPreview: false,
        background: { kind: "solid", color: "#000000" },
        underlay: [{ ...box, src: "under.jpg", cover: { x: 0.5, y: 0.5 }, clip: "M0 0H9V9Z" }],
        shapes: [{ x: 0, y: 0, width: 50, height: 50, fill: { kind: "solid", color: "#ffffff" } }],
        images: [{ ...box, src: "logo.jpg", crop: { x: 0.25, y: 0, width: 0.5, height: 1 } }],
        textBlocks: [],
      },
    });
    const drawn = calls.filter(({ what }) => what === "drawImage");
    expect(drawn.map(({ args }) => args.slice(1))).toEqual([
      [100, 0, 200, 200, 0, 0, 100, 100],
      [100, 0, 200, 200, 0, 0, 100, 100],
    ]);
    const order = calls.map(({ what }) => what);
    expect(order.indexOf("clip")).toBeLessThan(order.indexOf("drawImage"));
    const shape = order.findIndex((what, index) => (what === "fill" || what === "fillRect") && index > order.indexOf("drawImage"));
    expect(shape).toBeGreaterThan(order.indexOf("drawImage"));
    expect(shape).toBeLessThan(order.lastIndexOf("drawImage"));
  });
});
