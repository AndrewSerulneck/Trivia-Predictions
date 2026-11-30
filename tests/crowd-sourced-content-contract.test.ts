import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { PublishedBoard } from "@/lib/crowdSourced/content/boards";
import { checkContent } from "@/lib/crowdSourced/content/contentLine";
import { isPlayableBoard } from "@/lib/crowdSourced/scoring";

// docs/crowd-sourced-plan.md §6 and §7: the sheet and boards.json hold the hidden answers.
const files = (dir: string): string[] =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]))
    : [];

describe("hidden answers stay on the server", () => {
  it("nothing the app ships imports the sheet or boards.json", () => {
    const code = ["app", "components", "lib", "types", "proxy.ts"]
      .flatMap((root) => (root.endsWith(".ts") ? [root] : files(root)))
      .filter((f) => /\.(tsx?|jsx?|cjs|mjs)$/.test(f));
    expect(code.length).toBeGreaterThan(100);
    // An import, require, dynamic import or file read: any quoted path into the folder. Comments don't quote it.
    const importers = code.filter((f) => /["'`][^"'`\n]*data\/crowd-sourced\/[^"'`\n]*["'`]/.test(readFileSync(f, "utf8")));
    expect(importers).toEqual([]);
  });
});

describe("published boards", () => {
  const file = "data/crowd-sourced/boards.json";
  const boards = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as PublishedBoard[]) : [];

  it("are all playable and pass the word list", () => {
    expect(new Set(boards.map((b) => b.id)).size).toBe(boards.length);
    for (const board of boards) {
      expect(isPlayableBoard(board), board.id).toBe(true);
      const shown = [board.question, ...board.answers.flatMap((a) => [a.label, ...a.aliases])];
      expect(shown.filter((text) => checkContent(text) === "blocked"), board.id).toEqual([]);
    }
  });
});
