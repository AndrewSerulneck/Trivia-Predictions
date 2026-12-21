import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { questionProblems } from "@/lib/crowdSourced/content/questionRules";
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
// Our game's code and copy only. Survey questions and topics may use any words (D125).
/** Andrew asked for this sentence on the fourth tutorial card, with this word (D126, 2026-12-20). Nowhere else. */
const ALLOWED = { file: "lib/crowdSourced/howToPlay.ts", line: "a chance to steal that round’s points" };
const BANNED: readonly RegExp[] = [
  /\bfeud\b/i, /survey says/i, /fast money/i, /face.?off/i, /\bstrikes?\b/i, /good answer/i,
  /(number one|no\. ?1|#1) answer/i, /last call/i, /\bbuzzer/i,
];

describe("Crowd Sourced is our own game", () => {
  const ours = OURS.flatMap(files).filter((f) => /\.(tsx?|cjs|mjs|json|csv|txt|sql)$/.test(f));

  it("uses none of another show's words", () => {
    expect(ours.length).toBeGreaterThan(5);
    for (const file of ours) {
      const text = readFileSync(file, "utf8");
      const checked = file === ALLOWED.file ? text.replace(ALLOWED.line, "") : text;
      for (const banned of BANNED) expect(checked, file).not.toMatch(banned);
    }
  });

  it("calls the last chance Steal, never Swing (D128), and says who plays first after the Tip-Off (D134)", () => {
    for (const file of ours) {
      const code = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*$/gm, "");
      expect(code, file).not.toMatch(/\bSwing\b|\bswings\b/);
      expect(code, file).not.toContain("The more popular answer");
    }
  });

  it("lets a survey question and its topic use any words (D125)", () => {
    const fields = { style: "standard", tranche: 1 };
    expect(questionProblems({ ...fields, question: "What gets the biggest buzzer at a game show?", topic: "game shows" })).toEqual([]);
    expect(questionProblems({ ...fields, question: "Name something people steal from a hotel.", topic: "last call" })).toEqual([]);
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
      duplicateRetries: 2, suggestionsPerTurn: 3, answerMaxChars: 60, teamNameMaxChars: 16, skipAfterTimeouts: 2, awayAfterMs: 45_000,
      forfeitAfterMs: 75_000, unattendedAfterMs: 5_000, returnGraceMs: 20_000, abandonAfterMs: 120_000,
      submitGraceMs: 750, collectGraceMs: 2_500, recentBoardDays: 60,
      ms: { boardIntro: 4_000, tipOff: 60_000, turn: 60_000, swing: 60_000, boardReveal: 20_000, halftime: 20_000, closing: 60_000, closingReveal: 15_000, judging: 6_000 },
    });
    expect(CROWD_SOURCED_RULES.boardMultipliers).toHaveLength(CROWD_SOURCED_RULES.boardsPerGame);
  });
});
