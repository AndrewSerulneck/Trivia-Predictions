import { beforeEach, describe, expect, it, vi } from "vitest";

// survey-pull's paged read of every question (docs/crowd-survey-question-admin-plan.md CR1.3, F6). A delete between two
// pages shifts the offsets; the read must refuse rather than miss a question (the pull would drop its row). The list RPC
// is mocked over a table that can change between calls: call n sees tables[n] (the last one from then on).
let tables: string[][] = [];
let calls = 0;

vi.mock("server-only", () => ({}));
vi.mock("@/lib/crowdSourced/server/survey", () => ({
  listSurveyQuestions: async ({ offset, limit }: { offset: number; limit: number }) => {
    const table = tables[Math.min(calls++, tables.length - 1)];
    return {
      total: table.length,
      topics: [],
      tranches: [],
      questions: table.slice(offset, offset + limit).map((id) => ({ id, question: `Made-up ${id}?`, topic: "Food", style: "standard", tranche: 1, ask: true })),
    };
  },
}));

const { readAllSurveyQuestions } = await import("@/lib/crowdSourced/server/surveySheet");

const ids = (from: number, count: number): string[] => Array.from({ length: count }, (_, i) => `cs-${from + i}`);
const TABLE = ids(100, 250);
const without = (id: string): string[] => TABLE.filter((x) => x !== id);

describe("readAllSurveyQuestions", () => {
  beforeEach(() => {
    calls = 0;
  });

  it("returns every question across pages, each once", async () => {
    tables = [TABLE];
    expect((await readAllSurveyQuestions()).map((q) => q.id)).toEqual(TABLE);
    tables = [[]];
    expect(await readAllSurveyQuestions()).toEqual([]);
  });

  it("refuses when a question already read is deleted between pages", async () => {
    tables = [TABLE, without("cs-150")];
    await expect(readAllSurveyQuestions()).rejects.toThrow("Questions changed while reading. Run again.");
  });

  it("refuses a delete plus an add between pages, which leaves the total the same", async () => {
    tables = [TABLE, [...without("cs-150"), "cs-999"]];
    await expect(readAllSurveyQuestions()).rejects.toThrow("Questions changed while reading. Run again.");
  });

  it("refuses when a question is added between pages", async () => {
    tables = [TABLE, [...TABLE, "cs-999"]];
    await expect(readAllSurveyQuestions()).rejects.toThrow("Questions changed while reading. Run again.");
  });
});
