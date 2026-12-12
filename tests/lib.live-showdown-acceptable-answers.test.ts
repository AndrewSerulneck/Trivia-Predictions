import { createRequire } from "node:module";
import { describe, expect, it, vi } from "vitest";
import {
  explainWriteInAnswerMatchWithVariants,
  gradeWriteInAnswer,
  gradeWriteInAnswerWithVariants,
} from "@/lib/liveShowdownGrading";

vi.mock("server-only", () => ({}));

const require = createRequire(import.meta.url);
const { normalizeAndValidate } = require("../scripts/import-trivia-questions.cjs") as {
  normalizeAndValidate: (questions: unknown[]) => Array<{
    slug: string;
    options: string[];
    correct_answer: number;
    answer_format: string;
    question_pool: string;
  }>;
};

function liveQuestion(overrides: Record<string, unknown> = {}) {
  return {
    slug: "sample-live-question",
    question: "Which placeholder answer should pass?",
    answer: "This",
    category: "General",
    difficulty: "easy",
    __questionPool: "live_showdown",
    __answerFormat: "write_in",
    ...overrides,
  };
}

describe("live showdown acceptable answers", () => {
  it("accepts the canonical answer", async () => {
    await expect(gradeWriteInAnswerWithVariants("This", "This")).resolves.toBe(true);
  });

  it("accepts a secondary acceptable answer", async () => {
    await expect(
      gradeWriteInAnswerWithVariants("That", "This", undefined, undefined, ["That"])
    ).resolves.toBe(true);
  });

  it("returns a trace that stays in parity with acceptable answer grading", async () => {
    const evaluation = await explainWriteInAnswerMatchWithVariants("That", "This", undefined, undefined, ["That"]);

    expect(evaluation.matched).toBe(true);
    expect(evaluation.matchedSource).toBe("acceptable");
    expect(evaluation.matchedTarget).toBe("That");
    expect(evaluation.matchedBy).toBe("exact");
  });

  it("keeps backward-compatible live JSON questions with no acceptableAnswers", () => {
    const [row] = normalizeAndValidate([liveQuestion()]);

    expect(row.options).toEqual(["This"]);
    expect(row.correct_answer).toBe(0);
    expect(row.answer_format).toBe("write_in");
    expect(row.question_pool).toBe("live_showdown");
  });

  it("drops empty, duplicate, and canonical duplicate acceptableAnswers during import", () => {
    const [row] = normalizeAndValidate([
      liveQuestion({
        acceptableAnswers: ["", "That", "that", " This ", "  That  ", "Another"],
      }),
    ]);

    expect(row.options).toEqual(["This", "That", "Another"]);
    expect(row.correct_answer).toBe(0);
  });

  it("rejects bare team-name subsets when the correct answer includes a required year", () => {
    expect(gradeWriteInAnswer("Dolphins", "1972 Dolphins")).toBe(false);
    expect(gradeWriteInAnswer("19 Dolphins", "1972 Dolphins")).toBe(false);
  });

  it("accepts year-preserving shorthand for year-specific team answers", () => {
    expect(gradeWriteInAnswer("2016 Warriors", "2016 Golden State Warriors")).toBe(true);
  });

  it("accepts explicit year-shorthand acceptable answers", async () => {
    await expect(
      gradeWriteInAnswerWithVariants("72 Dolphins", "1972 Dolphins", undefined, undefined, ["72 Dolphins"])
    ).resolves.toBe(true);
  });

  it("reports subset matches the same way the grader accepts them", async () => {
    const evaluation = await explainWriteInAnswerMatchWithVariants("the Warriors", "Golden State Warriors");

    expect(evaluation.matched).toBe(true);
    expect(evaluation.matchedBy).toBe("word_subset");
    expect(evaluation.normalizedSubmitted).toBe("warriors");
    expect(evaluation.matchedTarget).toBe("Golden State Warriors");
  });

  it("keeps failing spelled-out 76ers submissions under current logic", async () => {
    const evaluation = await explainWriteInAnswerMatchWithVariants("Seventy Sixers", "76ers");

    expect(evaluation.matched).toBe(false);
    expect(evaluation.normalizedSubmitted).toBe("70 sixers");
    expect(evaluation.checkedTargets[0]?.normalizedTarget).toBe("76ers");
  });

  // F-D1 (Phase 10.1): the fuzzy rule paid points for a different number and for a 2-letter near miss.
  it("never credits a different number, even with the same words", () => {
    expect(gradeWriteInAnswer("5 minutes", "10 minutes")).toBe(false);
    expect(gradeWriteInAnswer("1973 Dolphins", "1972 Dolphins")).toBe(false);
    expect(gradeWriteInAnswer("Apollo 13", "Apollo 11")).toBe(false);
    expect(gradeWriteInAnswer("Magnificent Eight", "The Magnificent Seven")).toBe(false);
  });

  it("needs an exact match for a 1–2 character answer", () => {
    expect(gradeWriteInAnswer("Sa", "Sn")).toBe(false);
    expect(gradeWriteInAnswer("Tn", "Sn")).toBe(false);
    expect(gradeWriteInAnswer("Sn", "Sn")).toBe(true);
    expect(gradeWriteInAnswer("sn", "Sn")).toBe(true);
  });

  it("still forgives typos and keeps number shorthands after the F-D1 fix", () => {
    expect(gradeWriteInAnswer("Siene", "Seine")).toBe(true);
    expect(gradeWriteInAnswer("Sues canal", "Suez Canal")).toBe(true);
    expect(gradeWriteInAnswer("Stephen Spielberg", "Steven Spielberg")).toBe(true);
    expect(gradeWriteInAnswer("Palendrome", "Palindrome")).toBe(true);
    expect(gradeWriteInAnswer("10", "10 minutes")).toBe(true);
    expect(gradeWriteInAnswer("10 minuts", "10 minutes")).toBe(true);
    expect(gradeWriteInAnswer("Mohammad Ali", "Muhammad Ali")).toBe(true);
    expect(gradeWriteInAnswer("72 Dolphins", "1972 Dolphins")).toBe(true);
    expect(gradeWriteInAnswer("1972 Dolfins", "1972 Dolphins")).toBe(true);
    expect(gradeWriteInAnswer("Oceans Eleven", "Ocean's 11")).toBe(true);
  });
});
