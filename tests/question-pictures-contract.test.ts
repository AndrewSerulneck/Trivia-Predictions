// Live Trivia's small, self-hosted pictures (docs/tv-live-game-polish-plan.md Phase 2).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "@/data/live-trivia/question-media.json";
import { mustStayLinked, toQuestionMedia } from "@/lib/questionMedia";

const QUESTIONS = "data/live-trivia/categories";
const FILES = "public/question-media";
const entries = Object.entries(manifest as Record<string, { file: string; credit: string | null; fit: string }>);

const links = new Set(
  readdirSync(QUESTIONS)
    .filter((name) => name.endsWith(".json"))
    .flatMap((name) => (JSON.parse(readFileSync(join(QUESTIONS, name), "utf8")) as { questions: Array<{ imageUrl?: string }> }).questions)
    .flatMap(({ imageUrl }) => (imageUrl?.trim() ? [imageUrl.trim()] : [])),
);

describe("Live Trivia's small pictures", () => {
  it("every question picture but an Unsplash photo has one (if not, run `npm run live-trivia:pictures` and commit what it writes)", () => {
    expect(links.size).toBeGreaterThan(0);
    const missing = [...links].filter((link) => toQuestionMedia(link)?.kind === "image" && !mustStayLinked(link) && !(link in manifest));
    expect(missing).toEqual([]);
  });

  it("Unsplash photos are linked, never copied: its API rules", () => {
    expect(mustStayLinked("https://images.unsplash.com/photo-1?w=800&fit=crop")).toBe(true);
    expect(mustStayLinked("https://plus.unsplash.com/premium_photo-1?w=800")).toBe(true);
    expect(mustStayLinked("https://upload.wikimedia.org/wikipedia/commons/a/a2/unsplash.com/x.jpg")).toBe(false);
    expect(entries.filter(([link]) => mustStayLinked(link))).toEqual([]);
  });

  it("each is a WebP under 200 KB, and no file is left over", () => {
    for (const [link, { file }] of entries) {
      const path = join(FILES, file);
      expect(statSync(path).size, link).toBeLessThan(200 * 1024);
      expect(readFileSync(path).subarray(8, 12).toString("latin1"), link).toBe("WEBP");
    }
    expect(readdirSync(FILES).sort()).toEqual([...new Set(entries.map(([, { file }]) => file))].sort());
  });

  it("no file name gives an answer away", () => {
    for (const [link, { file }] of entries) expect(file, link).toMatch(/^[0-9a-f]{20}\.webp$/);
  });

  it("each keeps the credit and the fit its own link had", () => {
    for (const [link, { credit, fit }] of entries) {
      const original = toQuestionMedia(link);
      expect({ credit, fit }, link).toEqual({ credit: original?.credit, fit: original?.fit });
    }
  });

  it("the picture links, which name the answers, stay on the server", () => {
    expect(readFileSync("lib/questionPictures.ts", "utf8")).toMatch(/^import "server-only";/);
    expect(readFileSync("lib/questionMedia.ts", "utf8")).not.toContain("question-media.json");
  });

  it("they are cached for a year: a changed picture has a new name", () => {
    expect(readFileSync("next.config.ts", "utf8")).toMatch(
      /source: "\/question-media\/:path\*",\s*headers: \[\s*\{\s*key: "Cache-Control",\s*value: "public, max-age=31536000, immutable"/,
    );
  });
});
