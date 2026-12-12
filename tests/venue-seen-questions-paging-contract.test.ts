import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Admin simplification Phase 6 (docs/admin-simplification-plan.md): PostgREST returns at most 1,000 rows per read.
// The seeder once read a venue's seen questions unpaged, saw only 1,000 of 2,722, and served repeats. Every read of
// venue_seen_questions must page with .range(); the Live engine reads it only through loadVenueSeenQuestions.
const READ_WINDOW_LINES = 10;

const trackedSources = (): string[] =>
  execFileSync("git", ["ls-files", "-z", "lib", "app", "components", "scripts"], { encoding: "utf8" })
    .split("\0")
    .filter((file) => /\.(ts|tsx|cjs|mjs)$/.test(file));

describe("venue_seen_questions reads are paged", () => {
  it("every select on the table is followed by .range()", () => {
    const unpaged: string[] = [];
    for (const file of trackedSources()) {
      const lines = readFileSync(file, "utf8").split("\n");
      lines.forEach((line, index) => {
        if (!line.includes('from("venue_seen_questions")')) return;
        const window = lines.slice(index, index + READ_WINDOW_LINES).join("\n");
        const statement = window.split(";")[0] ?? "";
        if (statement.includes(".select(") && !statement.includes(".range(")) unpaged.push(`${file}:${index + 1}`);
      });
    }
    expect(unpaged).toEqual([]);
  });

  it("the Live engine and admin replacement read seen questions only through loadVenueSeenQuestions", () => {
    for (const file of ["lib/liveShowdownEngine.ts", "lib/liveShowdownAdmin.ts"]) {
      const source = readFileSync(file, "utf8");
      const selects = source.match(/from\("venue_seen_questions"\)\s*\n?\s*\.select\(/g) ?? [];
      expect(selects.length, file).toBe(file === "lib/liveShowdownEngine.ts" ? 1 : 0);
    }
  });
});
