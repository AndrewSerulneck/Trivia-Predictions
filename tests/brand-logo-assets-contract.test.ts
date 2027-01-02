import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig from "@/next.config";

const ROOT = process.cwd();
const walk = (dir: string): string[] =>
  readdirSync(join(ROOT, dir)).flatMap((name) => {
    const rel = join(dir, name);
    return statSync(join(ROOT, rel)).isDirectory() ? walk(rel) : [rel];
  });

describe("brand logo assets (speed plan Phase 2)", () => {
  it("serves small WebP logos, each far below the 1.7 MB original", () => {
    for (const size of [96, 192, 512]) {
      const { size: bytes } = statSync(join(ROOT, `public/brand/web/htc-logo-${size}.webp`));
      expect(bytes).toBeLessThan(100 * 1024);
    }
  });

  it("no page or component loads the 1.7 MB originals", () => {
    const files = [...walk("app"), ...walk("components")].filter((f) => /\.(tsx?|css)$/.test(f));
    const offenders = files.filter((f) => {
      const src = readFileSync(join(ROOT, f), "utf8");
      if (f === "app/info/layout.tsx") return /HTC_Logo_Final/.test(src); // schema.org logo URL keeps the PNG
      return /brand\/htc-logo\.png|HTC_Logo_Final/.test(src);
    });
    expect(offenders).toEqual([]);
  });

  it("the root layout does not preload a logo on every page", () => {
    expect(readFileSync(join(ROOT, "app/layout.tsx"), "utf8")).not.toMatch(/rel="preload"[^>]*brand\//);
  });

  it("only versioned brand and font assets are cached immutably", async () => {
    const cfg = readFileSync(join(ROOT, "next.config.ts"), "utf8");
    expect(cfg).toMatch(/source: "\/brand\/web\/:path\*"[\s\S]*?public, max-age=31536000, immutable/);
    const rules = await nextConfig.headers?.();
    expect(rules?.filter((rule) => rule.headers.some((header) => header.value.includes("immutable"))).map((rule) => rule.source))
      // /promo: Share to social sounds, versioned by name (-v1); tests/promo-coverage-contract.test.ts.
      // /question-media: question pictures, named by what is in them (scripts/build-question-media.mjs).
      // /face: the funny selfie filters' tracker and art, versioned by folder (/face/v1); tests/face-filters.test.ts.
      .toEqual(["/brand/web/:path*", "/promo/:path*", "/question-media/:path*", "/fonts/:path*", "/face/:path*"]);
  });
});
