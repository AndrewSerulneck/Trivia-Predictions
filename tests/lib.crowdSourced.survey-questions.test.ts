import { describe, expect, it } from "vitest";
import { SHEET_COLUMNS } from "@/lib/crowdSourced/content/boards";
import { formatCsv } from "@/lib/crowdSourced/content/csv";
import { PRACTICE } from "@/lib/crowdSourced/howToPlay";
import { surveyQuestionsFromSheet } from "@/lib/crowdSourced/survey/questions";
import { SEED_END, surveySeedSql, withSeed } from "@/lib/crowdSourced/survey/seed";

// The sheet's survey questions (docs/crowd-sourced-plan.md S1 step 3; D95, D100) and the seed they made for
// crowd_survey_questions (docs/crowd-survey-question-admin-plan.md Phase 2, D110).
type Row = { id: string; question: string; style?: string; tranche?: string; ask?: string };

const sheet = (rows: Row[], extra: string[] = ["tranche", "ask"]): string => {
  // Extra columns go where S0 and S1 put them: after `question`.
  const header = [...SHEET_COLUMNS.slice(0, 4), ...extra, ...SHEET_COLUMNS.slice(4)];
  return formatCsv([header, ...rows.map((r) => header.map((c) => {
    if (c === "id") return r.id;
    if (c === "style") return r.style ?? "standard";
    if (c === "topic") return "Bar life";
    if (c === "question") return r.question;
    if (c === "tranche") return r.tranche ?? "";
    if (c === "ask") return r.ask ?? "";
    return "";
  }))]);
};

describe("survey questions from the sheet", () => {
  it("keeps sheet order, style and tranche; a blank tranche is the last one", () => {
    const { questions, problems } = surveyQuestionsFromSheet(sheet([
      { id: "cs-203", question: "Third?", tranche: "2" },
      { id: "cs-201", question: "First?", style: "spicy", tranche: "1" },
      { id: "cs-202", question: "Second?" },
      { id: "cs-204", question: "Fourth?", tranche: "3" },
    ]));
    expect(problems).toEqual([]);
    expect(questions).toEqual([
      { id: "cs-203", question: "Third?", style: "standard", tranche: 2 },
      { id: "cs-201", question: "First?", style: "spicy", tranche: 1 },
      { id: "cs-202", question: "Second?", style: "standard", tranche: 3 },
      { id: "cs-204", question: "Fourth?", style: "standard", tranche: 3 },
    ]);
  });

  it("leaves out ask = no, retired ids and the practice question", () => {
    const { questions, problems } = surveyQuestionsFromSheet(sheet([
      { id: "cs-201", question: "Kept?" },
      { id: "cs-202", question: "Dropped?", ask: "no" },
      { id: "cs-203", question: "Also dropped?", ask: "No" },
      { id: "cs-050", question: "Retired?" },
      { id: "cs-204", question: PRACTICE.question },
    ]));
    expect(questions.map((q) => q.id)).toEqual(["cs-201"]);
    expect(problems).toEqual(["cs-050: this id is retired"]);
  });

  it("reads columns by name, and works before S0 and S1 add theirs", () => {
    const rows: Row[] = [{ id: "cs-201", question: "One?" }, { id: "cs-202", question: "Two?" }];
    expect(surveyQuestionsFromSheet(sheet(rows, [])).questions.map((q) => q.tranche)).toEqual([1, 1]);
    expect(surveyQuestionsFromSheet(sheet(rows, ["ask", "tranche"])).questions).toHaveLength(2);
  });

  it("refuses a typo in ask or tranche", () => {
    const { problems } = surveyQuestionsFromSheet(sheet([
      { id: "cs-201", question: "One?", ask: "maybe" },
      { id: "cs-202", question: "Two?", tranche: "0" },
      { id: "cs-203", question: "Three?", tranche: "1.5" },
    ]));
    expect(problems).toEqual([
      'cs-201: ask "maybe" must be blank or no',
      'cs-202: tranche "0" must be a whole number above 0, or blank',
      'cs-203: tranche "1.5" must be a whole number above 0, or blank',
    ]);
  });

  it("keeps switched-off rows, with their topic, for the database", () => {
    const { all } = surveyQuestionsFromSheet(sheet([
      { id: "cs-201", question: "Kept?", tranche: "2" },
      { id: "cs-202", question: "Off?", ask: "no" },
      { id: "cs-204", question: PRACTICE.question },
    ]));
    expect(all).toEqual([
      { id: "cs-201", question: "Kept?", style: "standard", tranche: 2, topic: "Bar life", ask: true },
      { id: "cs-202", question: "Off?", style: "standard", tranche: 2, topic: "Bar life", ask: false },
    ]);
  });
});

describe("the database seed (D110)", () => {
  it("is every survey row, quoted, in sheet order, with the highest id ever used", () => {
    const seed = surveySeedSql(sheet([
      { id: "cs-205", question: "Who's buying?", tranche: "1" },
      { id: "cs-203", question: "Off?", ask: "no", style: "spicy" },
      { id: "cs-950", question: PRACTICE.question },
    ]));
    expect(seed.ok).toBe(true);
    if (!seed.ok) return;
    expect(seed.sql.split("\n").slice(1)).toEqual([
      "-- 2 questions (1 asked), from the sheet as it stood after Phase 1.",
      "insert into public.crowd_survey_questions (id, question, topic, style, tranche, ask, position, updated_by) values",
      "  ('cs-205', 'Who''s buying?', 'Bar life', 'standard', 1, true, 1, 'sheet'),",
      "  ('cs-203', 'Off?', 'Bar life', 'spicy', 1, false, 2, 'sheet');",
      // The practice question isn't seeded, but its id is never issued again.
      "insert into public.crowd_survey_questions_meta (version, last_id) values (1, 950);",
      SEED_END,
    ]);
  });

  it("seeds nothing while the sheet has a problem", () => {
    expect(surveySeedSql(sheet([{ id: "cs-201", question: "One?", ask: "maybe" }]))).toEqual({
      ok: false, problems: ['cs-201: ask "maybe" must be blank or no'],
    });
  });

  it("replaces only the one seed block", () => {
    const file = "before\n-- seed:begin old\nold rows\n-- seed:end\nafter\n";
    expect(withSeed(file, "-- seed:begin new\n-- seed:end")).toBe("before\n-- seed:begin new\n-- seed:end\nafter\n");
    expect(() => withSeed("no block", "x")).toThrow(/one seed/);
    expect(() => withSeed(`${file}${file}`, "x")).toThrow(/one seed/);
  });
});
