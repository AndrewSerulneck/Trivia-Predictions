import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  brandInk,
  brandNudge,
  brandPathType,
  BRAND_PICTURE_LIMITS,
  contrastRatio,
  parseBrandColor,
  suggestBrandColor,
  type VenueBrand,
} from "@/lib/venueBrand";
import { readPictureFacts } from "@/lib/venueBrandFile";
import { brandPictureSize } from "@/lib/venueBrandImage";

// A bar's logo, photos and color (docs/instagram-growth-plan.md Phase B1): the rules, and the places that must follow them.

const ID = "0f8fad5b-d9cb-469f-a165-70867728950e";

describe("text on the bar's color", () => {
  it("is always at least 4.5:1, whatever they pick", () => {
    const steps = [0, 17, 34, 51, 68, 85, 102, 119, 136, 153, 170, 187, 204, 221, 238, 255];
    let worst = Infinity;
    for (const r of steps) {
      for (const g of steps) {
        for (const b of steps) {
          const color = `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
          worst = Math.min(worst, contrastRatio(color, brandInk(color)));
        }
      }
    }
    expect(worst).toBeGreaterThanOrEqual(4.5);
  });

  it("is white on dark and black on light", () => {
    expect(brandInk("#1b2a4a")).toBe("#ffffff");
    expect(brandInk("#ffd400")).toBe("#000000");
  });

  it("accepts only a full hex color", () => {
    expect(parseBrandColor(" #1F6FEB ")).toBe("#1f6feb");
    for (const bad of ["1f6feb", "#fff", "red", "#1f6feb;", null, 7]) expect(parseBrandColor(bad)).toBeNull();
  });
});

describe("the color suggested from a logo", () => {
  const pixels = (...groups: [number[], number][]): number[] => groups.flatMap(([rgba, count]) => Array.from({ length: count }, () => rgba).flat());

  it("is its main color, not the white around it or the black lettering", () => {
    expect(suggestBrandColor(pixels([[255, 255, 255, 255], 800], [[10, 10, 10, 255], 150], [[200, 30, 40, 255], 100], [[30, 60, 200, 255], 30]))).toBe(
      "#c81e28",
    );
  });

  it("ignores see-through pixels", () => {
    expect(suggestBrandColor(pixels([[0, 255, 0, 0], 900], [[20, 90, 160, 255], 100]))).toBe("#145aa0");
  });

  it("is nothing for a black, white, grey or empty logo", () => {
    expect(suggestBrandColor(pixels([[255, 255, 255, 255], 50], [[0, 0, 0, 255], 50], [[128, 130, 127, 255], 50]))).toBeNull();
    expect(suggestBrandColor(pixels([[200, 30, 40, 0], 50]))).toBeNull();
    expect(suggestBrandColor([])).toBeNull();
  });
});

describe("what an uploaded file really is", () => {
  const picture = (width: number, height: number) => sharp({ create: { width, height, channels: 4, background: { r: 200, g: 30, b: 40, alpha: 0.5 } } });

  it("reads the type and size of real PNG, JPEG and WebP files", async () => {
    const [png, jpeg, progressive, lossy, lossless, plain] = await Promise.all([
      picture(300, 200).png().toBuffer(),
      picture(1600, 1067).jpeg().withMetadata().toBuffer(),
      picture(640, 480).jpeg({ progressive: true }).toBuffer(),
      picture(500, 333).webp().toBuffer(),
      picture(500, 333).webp({ lossless: true }).toBuffer(),
      picture(500, 333).flatten().webp().toBuffer(),
    ]);
    expect(readPictureFacts(png)).toEqual({ type: "image/png", width: 300, height: 200 });
    expect(readPictureFacts(jpeg)).toEqual({ type: "image/jpeg", width: 1600, height: 1067 });
    expect(readPictureFacts(progressive)).toEqual({ type: "image/jpeg", width: 640, height: 480 });
    for (const webp of [lossy, lossless, plain]) expect(readPictureFacts(webp)).toEqual({ type: "image/webp", width: 500, height: 333 });
  });

  it("refuses anything else, however it is named", async () => {
    const gif = await picture(40, 40).gif().toBuffer();
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'.padEnd(80));
    const brokenJpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xd9]), Buffer.alloc(60)]);
    for (const bytes of [gif, svg, brokenJpeg, Buffer.alloc(100), Buffer.alloc(0), Buffer.from([0x89, 0x50])]) expect(readPictureFacts(bytes)).toBeNull();
  });
});

describe("a picture's name and size", () => {
  it("belongs to one venue and one kind", () => {
    expect(brandPathType("bar-1", "logo", `bar-1/logo-${ID}.png`)).toBe("image/png");
    expect(brandPathType("bar-1", "photo", `bar-1/photo-${ID}.jpg`)).toBe("image/jpeg");
    for (const bad of [`bar-2/logo-${ID}.png`, `bar-1/photo-${ID}.png`, `bar-1/../bar-2/logo-${ID}.png`, `bar-1/logo-${ID}.svg`, "bar-1/logo-1.png", ""]) {
      expect(brandPathType("bar-1", "logo", bad)).toBeNull();
    }
  });

  it("fits the limit, keeps its shape and is never enlarged", () => {
    expect(brandPictureSize("logo", 2000, 1000)).toEqual({ width: 512, height: 256 });
    expect(brandPictureSize("photo", 3024, 4032)).toEqual({ width: 1200, height: 1600 });
    expect(brandPictureSize("photo", 640, 480)).toEqual({ width: 640, height: 480 });
    expect(brandPictureSize("logo", 9000, 2)).toEqual({ width: 512, height: 1 });
  });
});

describe("the nudge (I27)", () => {
  const file = { path: "p", url: "u" };
  const brand = (over: Partial<VenueBrand>): VenueBrand => ({ logo: null, photos: [], color: null, ...over });

  it("names only what is missing, and goes away when both are there", () => {
    expect(brandNudge(brand({}))).toBe("Your logo and photos make better posts.");
    expect(brandNudge(brand({ photos: [file] }))).toBe("Your logo makes better posts.");
    expect(brandNudge(brand({ logo: file }))).toBe("Your photos make better posts.");
    expect(brandNudge(brand({ logo: file, photos: [file] }))).toBeNull();
  });
});

describe("the storage bucket and the files", () => {
  const sql = readFileSync("supabase/migrations/20261226144208_venue_brand.sql", "utf8");

  it("takes only the pictures we check, up to the largest size we allow, and has no browser write rule", () => {
    expect(sql).toContain("array['image/png', 'image/jpeg', 'image/webp']");
    expect(sql).toContain(`true, ${Math.max(...Object.values(BRAND_PICTURE_LIMITS).map((limit) => limit.bytes))},`);
    expect(sql).not.toMatch(/create policy/i);
    expect(sql).toMatch(/revoke all on table public\.venue_brand from anon, authenticated/);
  });

  it("every place that deletes a venue also removes its files", () => {
    const sources = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const file = path.join(dir, name);
        return statSync(file).isDirectory() ? sources(file) : /\.tsx?$/.test(name) ? [file] : [];
      });
    const deleting = [...sources("lib"), ...sources("app")].filter((file) => /\.from\("venues"\)\s*\.delete\(/.test(readFileSync(file, "utf8")));
    // Signup undoes a venue it made in the same request, before anyone could sign in to it.
    const exempt = path.join("app", "api", "owner", "signup", "route.ts");
    expect(deleting).toContain(path.join("lib", "admin.ts"));
    for (const file of deleting.filter((name) => name !== exempt)) {
      expect(readFileSync(file, "utf8"), file).toMatch(/await removeVenueBrandFiles\(/);
    }
  });
});
