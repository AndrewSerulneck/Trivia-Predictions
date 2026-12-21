import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("/info look and feel (redesign Phase 7)", () => {
  it("the hero video never plays under reduced motion, and preloads its poster", () => {
    const src = readFileSync("components/info/HeroVideo.tsx", "utf8");
    expect(src).toContain("prefers-reduced-motion: reduce");
    expect(src).not.toMatch(/\bautoPlay\b/);
    expect(src).toContain('rel="preload"');
  });

  it("no slate-500 body text (fails the contrast check on the dark page)", () => {
    expect(readFileSync("app/info/page.tsx", "utf8")).not.toContain("text-slate-500");
  });
});
