import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SHEET_COLUMNS, buildBoards, readSheet } from "@/lib/crowdSourced/content/boards";
import { formatCsv } from "@/lib/crowdSourced/content/csv";
import { PRACTICE } from "@/lib/crowdSourced/howToPlay";
import { questionsMarkdown, syncSheet } from "@/lib/crowdSourced/content/sheetSync";
import { type SurveySheetQuestion, surveyQuestionsFromSheet } from "@/lib/crowdSourced/survey/questions";

// docs/crowd-survey-question-admin-plan.md Phase 5. All content is made up (D9).
const COLUMNS = [...SHEET_COLUMNS, "tranche", "ask"];
const row = (id: string, more: Record<string, string> = {}): string[] => {
  const cells: Record<string, string> = { id, style: "standard", topic: "Food", question: `Made-up question ${id}?`, tranche: "1", ...more };
  return COLUMNS.map((c) => cells[c] ?? "");
};
const ANSWERED = { total_people: "10", sources: "asked at a bar, \"quoted\"", collected_on: "2026-12-01", answer_1: "Cheese", people_1: "4", answer_2: "Ham", people_2: "3" };
const SHEET = formatCsv([
  COLUMNS,
  row("cs-050", { question: "Retired one?" }),
  row("cs-901", ANSWERED),
  row("cs-902"),
  row("cs-903", { tranche: "2", ask: "no" }),
  row("cs-904", { question: PRACTICE.question }),
  row("cs-905"),
]);
const q = (id: string, more: Partial<SurveySheetQuestion> = {}): SurveySheetQuestion =>
  ({ id, question: `Made-up question ${id}?`, topic: "Food", style: "standard", tranche: 1, ask: true, ...more });
const TABLE = [q("cs-901"), q("cs-902"), q("cs-903", { tranche: 2, ask: false }), q("cs-905")];
const cells = (text: string): string[][] => text.trim().split("\n").map((l) => l.split(","));

describe("syncSheet", () => {
  it("changes nothing when the sheet already matches, and returns the same text", () => {
    const out = syncSheet(SHEET, TABLE);
    expect(out).toEqual({ text: SHEET, added: [], changed: [], removed: [] });
  });

  it("writes changed columns, adds new ids at the bottom, removes deleted ones, and says which", () => {
    const table = [
      q("cs-901", { question: "Reworded?", topic: "Bar life", style: "spicy", tranche: 3 }),
      q("cs-902", { ask: false }),
      q("cs-903", { tranche: 2, ask: true }),
      q("cs-906", { question: "Brand new, with a comma?" }),
    ];
    const out = syncSheet(SHEET, table);
    expect(out).toMatchObject({ added: ["cs-906"], changed: ["cs-901", "cs-902", "cs-903"], removed: ["cs-905"] });
    const sheet = readSheet(out.text);
    expect(sheet.header).toEqual(COLUMNS);
    const built = surveyQuestionsFromSheet(out.text);
    expect(built.problems).toEqual(["cs-050: this id is retired"]);
    expect(built.all.map((x) => [x.id, x.question, x.topic, x.style, x.tranche, x.ask])).toEqual([
      ["cs-901", "Reworded?", "Bar life", "spicy", 3, true],
      ["cs-902", "Made-up question cs-902?", "Food", "standard", 1, false],
      ["cs-903", "Made-up question cs-903?", "Food", "standard", 2, true],
      ["cs-906", "Brand new, with a comma?", "Food", "standard", 1, true],
    ]);
  });

  it("keeps every answer column, the retired row and the practice question exactly", () => {
    const out = syncSheet(SHEET, [q("cs-901", { question: "Reworded?" }), q("cs-902"), q("cs-903", { tranche: 2, ask: false })]);
    const before = readSheet(SHEET).cells;
    const after = readSheet(out.text).cells;
    const answerColumns = readSheet(SHEET).header.map((h, i) => (/^(total_people|sources|collected_on|answer_\d|people_\d)$/.test(h) ? i : -1)).filter((i) => i >= 0);
    for (const line of before) {
      if (line[0] === "cs-905") continue;
      const same = after.find((l) => l[0] === line[0]);
      expect(same, line[0]).toBeDefined();
      for (const c of answerColumns) expect(same?.[c], `${line[0]} column ${c}`).toBe(line[c]);
    }
    expect(after.find((l) => l[0] === "cs-050")).toEqual(before.find((l) => l[0] === "cs-050"));
    expect(after.find((l) => l[0] === "cs-904")).toEqual(before.find((l) => l[0] === "cs-904"));
  });

  it("is steady: running it on its own output changes nothing", () => {
    const table = [q("cs-901", { question: "Reworded?" }), q("cs-907", { ask: false })];
    const once = syncSheet(SHEET, table);
    const twice = syncSheet(once.text, table);
    expect(twice).toEqual({ text: once.text, added: [], changed: [], removed: [] });
  });

  it("treats a typed 'No' as off and a blank tranche cell as a change", () => {
    const sheet = formatCsv([COLUMNS, row("cs-901", { ask: "No" }), row("cs-902", { tranche: "" })]);
    const out = syncSheet(sheet, [q("cs-901", { ask: false }), q("cs-902")]);
    expect(out.changed).toEqual(["cs-902"]);
  });

  it("refuses a sheet without the question columns", () => {
    expect(() => syncSheet("id,question\ncs-901,Hi?\n", [])).toThrow(/missing columns/);
  });

  it("leaves the boards the build makes unchanged when nothing changed", () => {
    const sheet = readSheet(SHEET);
    const same = readSheet(syncSheet(SHEET, TABLE).text);
    expect(JSON.stringify(buildBoards(same.rows))).toBe(JSON.stringify(buildBoards(sheet.rows)));
  });

  it("round-trips the real sheet's questions, topics and styles", () => {
    const real = readFileSync("data/crowd-sourced/starter-questions.csv", "utf8");
    const { all } = surveyQuestionsFromSheet(real);
    const out = syncSheet(real, all);
    expect(out.added).toEqual([]);
    expect(out.removed).toEqual([]);
    expect(out.changed.length).toBeLessThan(all.length);
    const again = surveyQuestionsFromSheet(out.text).all;
    expect(again).toEqual(all);
    expect(cells(real)[0]).toEqual(cells(out.text)[0]);
  });
});

describe("questionsMarkdown", () => {
  const md = questionsMarkdown([
    q("cs-2", { tranche: 2 }), q("cs-1", { style: "spicy", topic: "Bar life" }), q("cs-3", { topic: "Bar life" }), q("cs-4", { ask: false, tranche: 1 }),
  ]);
  it("lists asked questions by tranche then topic, spicy marked, switched off last, and points to the admin", () => {
    expect(md).toContain("/admin");
    expect(md.indexOf("## Tranche 1: 2 questions (1 standard, 1 spicy)")).toBeLessThan(md.indexOf("## Tranche 2: 1 questions (1 standard, 0 spicy)"));
    expect(md).toContain("**Bar life**\n\n- cs-1: Made-up question cs-1? *(spicy)*\n- cs-3: Made-up question cs-3?");
    expect(md.indexOf("## Switched off")).toBeGreaterThan(md.indexOf("## Tranche 2"));
    expect(md.endsWith("cs-4: Made-up question cs-4?\n")).toBe(true);
  });
});
