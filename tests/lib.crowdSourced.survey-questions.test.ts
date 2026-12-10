import { describe, expect, it } from "vitest";
import { SHEET_COLUMNS } from "@/lib/crowdSourced/content/boards";
import { formatCsv } from "@/lib/crowdSourced/content/csv";
import { PRACTICE } from "@/lib/crowdSourced/howToPlay";
import { serializeSurveyQuestions, surveyQuestionsFromSheet } from "@/lib/crowdSourced/survey/questions";

// The sheet → survey-questions.json (docs/crowd-sourced-plan.md S1 step 3; D95, D100).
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

  it("writes one question a line", () => {
    const text = serializeSurveyQuestions([{ id: "cs-201", question: 'Say "hi"?', style: "standard", tranche: 1 }]);
    expect(text).toBe('[\n  {"id":"cs-201","question":"Say \\"hi\\"?","style":"standard","tranche":1}\n]\n');
    expect(JSON.parse(text)).toHaveLength(1);
  });
});
