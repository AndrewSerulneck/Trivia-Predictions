import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// /info page frame (docs/info-page-redesign-plan.md Phase 3, D5, D6).
const root = process.cwd();
const read = (path: string): string => readFileSync(join(root, path), "utf8");
const infoFiles = ["app/info", "components/info"].flatMap((dir) =>
  readdirSync(join(root, dir))
    .filter((name) => /\.tsx?$/.test(name))
    .map((name) => `${dir}/${name}`),
);
const page = read("app/info/page.tsx");
const topBar = read("components/info/InfoTopBar.tsx");

describe("/info page frame", () => {
  it("is a server page; only small parts run in the browser", () => {
    expect(page).not.toMatch(/^\s*["']use client["']/m);
  });

  it("is Tailwind only: no <style> block, no inline styles, no old htm- classes", () => {
    for (const file of infoFiles) {
      const code = read(file);
      expect(code, file).not.toContain("<style");
      expect(code, file).not.toMatch(/style=\{\{/);
      expect(code, file).not.toMatch(/htm-[a-z]/);
      // Tailwind 3 has no /3 or /8 opacity step: such a class silently renders nothing. Use /[0.03], /[0.08].
      expect(code, file).not.toMatch(/\/(3|8)(?=[\s"'`])/);
    }
  });

  it("has one accent: no indigo, amber or white buttons", () => {
    for (const file of infoFiles) {
      expect(read(file), file).not.toMatch(/from-indigo-\d|to-indigo-500|amber-\d|bg-white px-/);
    }
  });

  it("keeps the sections in the planned order", () => {
    const order = ["overview", "fire-tv", "games", "how-it-works", "features", "pricing", "faq", "contact"];
    const positions = order.map((id) => page.indexOf(`id="${id}"`));
    expect(positions.every((p) => p > 0), JSON.stringify(Object.fromEntries(order.map((id, i) => [id, positions[i]])))).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    // For players (#app) sits between the FAQ and Contact.
    const app = page.indexOf("<AppStoreDownloadSection />");
    expect(app).toBeGreaterThan(page.indexOf('id="faq"'));
    expect(app).toBeLessThan(page.indexOf('id="contact"'));
  });

  it("hero: one main button and See the Games; Play and Partner Login live in the top bar (D5)", () => {
    const hero = page.slice(page.indexOf("<h1"), page.indexOf('id="overview"'));
    expect(hero).toContain("Get Your Venue Started");
    expect(hero).toContain("See the Games");
    expect(hero).not.toContain("Play Hightop Challenge");
    expect(hero).not.toContain("Partner Login");
    expect(topBar).toContain("Play Hightop Challenge");
    expect(topBar).toContain("Partner Login");
    expect(topBar).toContain("Sign Up");
    expect(topBar).toContain("Get Your Venue Started");
  });

  it("drops the repeats (D5): no quote band, no social icons in the top bar", () => {
    const all = infoFiles.map(read).join("\n");
    expect(all).not.toContain("with Hightop Challenge.&rdquo;");
    expect(topBar).not.toContain("instagram.com");
    expect(topBar).not.toContain("facebook.com");
  });
});
