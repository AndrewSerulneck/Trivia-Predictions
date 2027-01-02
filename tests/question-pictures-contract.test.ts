// Live Trivia's small, self-hosted pictures (docs/tv-live-game-polish-plan.md Phase 2).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "@/data/live-trivia/question-media.json";
import { mustStayLinked, toQuestionMedia } from "@/lib/questionMedia";

const QUESTIONS = "data/live-trivia/categories";
const FILES = "public/question-media";
const all = Object.entries(manifest as Record<string, { file?: string; credit: string | null; fit: string }>);
/** The ones with a copy of their own. */
const entries = all.flatMap(([link, { file }]) => (file ? [[link, { file }] as const] : []));

type Question = { answer: string; acceptableAnswers?: string[]; imageUrl?: string; imageCredit?: string };
const questions = readdirSync(QUESTIONS)
  .filter((name) => name.endsWith(".json"))
  .flatMap((name) => (JSON.parse(readFileSync(join(QUESTIONS, name), "utf8")) as { questions: Question[] }).questions)
  .filter(({ imageUrl }) => imageUrl?.trim());
const linkOf = (question: Question) => String(question.imageUrl).trim();
const links = new Set(questions.map(linkOf));

describe("Live Trivia's small pictures", () => {
  it("every question picture has an entry (if not, run `npm run live-trivia:pictures` and commit what it writes)", () => {
    expect(links.size).toBeGreaterThan(0);
    const missing = [...links].filter((link) => toQuestionMedia(link)?.kind === "image" && !(link in manifest));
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

  it("each keeps the fit its own link had, and only an Unsplash photo is without a copy", () => {
    for (const [link, { file, fit }] of all) {
      expect(fit, link).toBe(toQuestionMedia(link)?.fit);
      expect(!file, link).toBe(mustStayLinked(link));
    }
  });

  it("names whoever took a photo, in the same words everywhere", () => {
    const credits = new Map(all.map(([link, { credit }]) => [link, credit]));
    for (const question of questions) {
      const name = question.imageCredit?.match(/^Photo(?: by|:) (.+) (?:on|via) (Unsplash|Wikimedia Commons)$/);
      if (!name || name[1] === "SpaceX") continue;
      expect(credits.get(linkOf(question))).toBe(`Photo: ${name[1]} / ${name[2]}`);
    }
    for (const [link, credit] of credits) expect(credit ?? "", link).not.toMatch(/https?:|User:|copyright/i);
  });

  it("no credit gives an answer away", () => {
    const wordsOf = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 3);
    for (const question of questions) {
      const credit = all.find(([link]) => link === linkOf(question))?.[1].credit ?? "";
      const name = credit.match(/^Photo: (.+) \/ /)?.[1] ?? "";
      const answers = [question.answer, ...(question.acceptableAnswers ?? [])].flatMap(wordsOf);
      expect(wordsOf(name).filter((word) => answers.some((a) => word.includes(a) || a.includes(word))), credit).toEqual([]);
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
