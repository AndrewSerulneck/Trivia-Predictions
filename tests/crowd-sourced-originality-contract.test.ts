import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseCsv } from "@/lib/crowdSourced/content/csv";
import { ORIGINALITY_BANNED } from "@/lib/crowdSourced/content/questionRules";
import { CROWD_SOURCED_RULES } from "@/lib/crowdSourced/rules";

// docs/crowd-sourced-plan.md §4: mechanics are free to use, another show's expression isn't. Every phase that adds a
// folder or a file adds it here. Docs aren't scanned: the plan has to name what it bans.
const files = (dir: string): string[] =>
  existsSync(dir)
    ? statSync(dir).isFile()
      ? [dir]
      : readdirSync(dir).flatMap((name) => files(path.join(dir, name)))
    : [];

const OURS = [
  "lib/crowdSourced", "components/crowd-sourced", "app/crowd-sourced", "app/api/crowd-sourced",
  "scripts/crowd-sourced-build-boards.cjs", "scripts/test-crowd-sourced-channels.cjs", "scripts/test-crowd-sourced-sql.cjs",
  "scripts/crowd-sourced-judge-gate.cjs", "tests/fixtures/crowd-sourced",
  // The bar's TV screens (Phase 4 of docs/crowd-sourced-tv-display-plan.md).
  "components/venue-screen/crowdSourced", "lib/venueScreenCrowdSourcedRound.ts", "lib/venueScreenCrowdSourcedFinale.ts",
  // The survey page (S1): its routes, page and scripts; its questions' seed (D110) and seed script.
  "app/api/ask", "app/ask", "components/ask", "scripts/render-ask-link-preview.cjs", "scripts/test-crowd-survey-sql.cjs",
  "scripts/crowd-survey-seed-sql.cjs", "supabase/migrations/20261211163736_crowd_survey_questions.sql",
  // The survey's admin panel and export (S4).
  "app/api/admin/crowd-survey", "components/admin/sections/CrowdSurveySection.tsx", "scripts/crowd-sourced-survey-export.cjs",
  // The questions' admin (Phase 3 of docs/crowd-survey-question-admin-plan.md): its list function's migration.
  "supabase/migrations/20261211164943_crowd_survey_questions_list.sql",
];
// The list lives with the rules the admin and the sheet check a question by (Phase 3 of
// docs/crowd-survey-question-admin-plan.md); that file names the words, so it alone isn't scanned.
const BANNED = ORIGINALITY_BANNED;
const LIST = "lib/crowdSourced/content/questionRules.ts";

describe("Crowd Sourced is our own game", () => {
  const ours = OURS.flatMap(files).filter((f) => /\.(tsx?|cjs|mjs|json|csv|txt|sql)$/.test(f) && f !== LIST);

  it("uses none of another show's words", () => {
    expect(ours.length).toBeGreaterThan(5);
    expect(OURS.flatMap(files)).toContain(LIST);
    expect(BANNED.length).toBeGreaterThanOrEqual(10);
    for (const file of ours) for (const banned of BANNED) expect(readFileSync(file, "utf8"), file).not.toMatch(banned);
  });

  // In the data only the questions and topics are our wording. What people answered is theirs, whatever words it uses.
  it("asks its questions in its own words", () => {
    const [header, ...rows] = parseCsv(readFileSync("data/crowd-sourced/starter-questions.csv", "utf8"));
    const sheet = rows.flatMap((r) => [r[header.indexOf("topic")], r[header.indexOf("question")]]);
    const published = existsSync("data/crowd-sourced/boards.json")
      ? (JSON.parse(readFileSync("data/crowd-sourced/boards.json", "utf8")) as { topic: string; question: string }[])
      : [];
    const ourWords = [...sheet, ...published.flatMap((b) => [b.topic, b.question])];
    expect(ourWords.length).toBeGreaterThanOrEqual(200);
    for (const text of ourWords) for (const banned of BANNED) expect(text).not.toMatch(banned);
  });
});

describe("the engine is pure", () => {
  // With the survey page's numbers and question picker (S1), which are as pure.
  const engine = files("lib/crowdSourced").filter((f) => /(rules|types|random|scoring|engine|view|suggestions|selectBoards|survey\/pick)\.ts$/.test(f));

  it("has no clock, randomness, network, environment or outside imports", () => {
    expect(engine).toHaveLength(10);
    expect(engine).toEqual(expect.arrayContaining(["lib/crowdSourced/survey/rules.ts", "lib/crowdSourced/survey/pick.ts"]));
    for (const file of engine) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/Date\.|new Date|Math\.random|fetch\(|process\.|setTimeout|require\(|crypto/);
      for (const [, from] of text.matchAll(/from "([^"]+)"/g)) expect(from, file).toMatch(/^@\/lib\/crowdSourced\//);
    }
  });

  it("takes every rule number from rules.ts", () => {
    for (const name of ["engine", "view", "suggestions"]) {
      const code = readFileSync(`lib/crowdSourced/${name}.ts`, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
        .replace("< 0.5", ""); // the coin
      expect(code.match(/\b([3-9]|\d{2,}|\d+_\d+)\b/g) ?? [], name).toEqual([]);
    }
  });
});

describe("the rules are the plan's (§5)", () => {
  it("numbers", () => {
    expect(CROWD_SOURCED_RULES).toMatchObject({
      teamMin: 1, teamMax: 5, boardsPerGame: 5, boardMultipliers: [1, 1, 2, 2, 3], halftimeAfterBoard: 3,
      closingQuestions: 3, closingMultiplier: 2, answersMin: 4, answersMax: 7, missesPerBoard: 3, tipOffPairs: 2,
      duplicateRetries: 2, suggestionsPerTurn: 3, answerMaxChars: 60, skipAfterTimeouts: 2, awayAfterMs: 45_000,
      forfeitAfterMs: 45_000, unattendedAfterMs: 5_000, returnGraceMs: 20_000, abandonAfterMs: 120_000,
      submitGraceMs: 750, collectGraceMs: 2_500, recentBoardDays: 60,
      ms: { boardIntro: 4_000, tipOff: 20_000, turn: 30_000, swing: 30_000, boardReveal: 6_000, halftime: 20_000, closing: 20_000, judging: 6_000 },
    });
    expect(CROWD_SOURCED_RULES.boardMultipliers).toHaveLength(CROWD_SOURCED_RULES.boardsPerGame);
  });
});
