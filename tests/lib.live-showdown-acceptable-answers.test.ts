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

  // F-D3 (Phase 11.1): the alias rules matched letters inside words ("un" for United Nations, "india", "washington").
  it("never credits a different answer through letters inside an alias", () => {
    expect(gradeWriteInAnswer("Mount Etna", "Mount Vesuvius")).toBe(false);
    expect(gradeWriteInAnswer("Mount Kilimanjaro", "Mount Everest")).toBe(false);
    expect(gradeWriteInAnswer("Hungary", "United Kingdom")).toBe(false);
    expect(gradeWriteInAnswer("Brunei", "Hungary")).toBe(false);
    expect(gradeWriteInAnswer("Thunder", "Sun")).toBe(false);
    expect(gradeWriteInAnswer("Neptune", "Mount Rushmore")).toBe(false);
    expect(gradeWriteInAnswer("Iraq", "Syria")).toBe(false);
    expect(gradeWriteInAnswer("Lebanon", "Israel")).toBe(false);
    expect(gradeWriteInAnswer("Pakistan", "India")).toBe(false);
    expect(gradeWriteInAnswer("Indiana", "India")).toBe(false);
    expect(gradeWriteInAnswer("Denzel Washington", "George Washington")).toBe(false);
    expect(gradeWriteInAnswer("Lewis Hamilton", "Alexander Hamilton")).toBe(false);
    expect(gradeWriteInAnswer("Vince Lombardi", "William Shakespeare")).toBe(false);
  });

  it("still credits a whole alias", () => {
    expect(gradeWriteInAnswer("UN", "United Nations")).toBe(true);
    expect(gradeWriteInAnswer("U.N.", "United Nations")).toBe(true);
    expect(gradeWriteInAnswer("WW2", "World War II")).toBe(true);
    expect(gradeWriteInAnswer("Second World War", "World War II")).toBe(true);
    expect(gradeWriteInAnswer("NATO", "North Atlantic Treaty Organization")).toBe(true);
    expect(gradeWriteInAnswer("JFK", "John F. Kennedy")).toBe(true);
    expect(gradeWriteInAnswer("FDR", "Franklin D. Roosevelt")).toBe(true);
    expect(gradeWriteInAnswer("Lincoln", "Abraham Lincoln")).toBe(true);
    expect(gradeWriteInAnswer("Washington", "George Washington")).toBe(true);
    expect(gradeWriteInAnswer("MLK", "Martin Luther King Jr.")).toBe(true);
    expect(gradeWriteInAnswer("Iraq", "Mesopotamia")).toBe(true);
    expect(gradeWriteInAnswer("UK", "Great Britain")).toBe(true);
    expect(gradeWriteInAnswer("Burma", "Myanmar")).toBe(true);
  });

  // F-D2 (Phase 11.1): a word subset made only of generic words ("New", "Mount", "The") scored.
  it("never credits a part of the answer made only of generic words", () => {
    expect(gradeWriteInAnswer("New", "New York")).toBe(false);
    expect(gradeWriteInAnswer("Mount", "Mount Vesuvius")).toBe(false);
    expect(gradeWriteInAnswer("Mt", "Mount Everest")).toBe(false);
    expect(gradeWriteInAnswer("The", "The Beatles Anthology")).toBe(false);
    expect(gradeWriteInAnswer("North", "North Carolina")).toBe(false);
    expect(gradeWriteInAnswer("Jr", "George S. Patton Jr.")).toBe(false);
  });

  // F-D5 (CR-D.2): the country and person rewrites changed an alias anywhere in the text ("korea" inside "North Korea"),
  // so two different answers normalized alike and a typo rule paid.
  it("never credits a different country or person that shares an alias's words", () => {
    expect(gradeWriteInAnswer("South Korea", "North Korea")).toBe(false);
    expect(gradeWriteInAnswer("North Korea", "South Korea")).toBe(false);
    expect(gradeWriteInAnswer("Korea", "North Korea")).toBe(false);
    expect(gradeWriteInAnswer("DPRK", "South Korea")).toBe(false);
    expect(gradeWriteInAnswer("WW1", "World War II")).toBe(false);
    expect(gradeWriteInAnswer("World War I", "World War II")).toBe(false);
    expect(gradeWriteInAnswer("Teddy Roosevelt", "Franklin D. Roosevelt")).toBe(false);
    expect(gradeWriteInAnswer("George Washington", "Washington D.C.")).toBe(false);
  });

  it("still credits a whole country, person or event alias after the F-D5 fix", () => {
    expect(gradeWriteInAnswer("Korea", "South Korea")).toBe(true);
    expect(gradeWriteInAnswer("DPRK", "North Korea")).toBe(true);
    expect(gradeWriteInAnswer("North Korea", "DPRK")).toBe(true);
    expect(gradeWriteInAnswer("USA", "United States")).toBe(true);
    expect(gradeWriteInAnswer("America", "United States")).toBe(true);
    expect(gradeWriteInAnswer("The United States of America", "USA")).toBe(true);
    expect(gradeWriteInAnswer("Holland", "Netherlands")).toBe(true);
    expect(gradeWriteInAnswer("Holland", "The Netherlands")).toBe(true);
    expect(gradeWriteInAnswer("Soviet Union", "Russia")).toBe(true);
    expect(gradeWriteInAnswer("UK", "Great Britain")).toBe(true);
    expect(gradeWriteInAnswer("Britain", "United Kingdom")).toBe(true);
    expect(gradeWriteInAnswer("United Kingdom", "Great Britain")).toBe(true);
    expect(gradeWriteInAnswer("Persia", "Iran")).toBe(true);
    expect(gradeWriteInAnswer("Ottoman Empire", "Turkey")).toBe(true);
    expect(gradeWriteInAnswer("JFK", "John F. Kennedy")).toBe(true);
    expect(gradeWriteInAnswer("John F. Kennedy", "JFK")).toBe(true);
    expect(gradeWriteInAnswer("Lincoln", "Abraham Lincoln")).toBe(true);
    expect(gradeWriteInAnswer("Abe Lincoln", "Abraham Lincoln")).toBe(true);
    expect(gradeWriteInAnswer("Hamilton", "Alexander Hamilton")).toBe(true);
    expect(gradeWriteInAnswer("Steph Curry", "Stephen Curry")).toBe(true);
    expect(gradeWriteInAnswer("Teddy Roosevelt", "Theodore Roosevelt")).toBe(true);
    expect(gradeWriteInAnswer("WWII", "World War 2")).toBe(true);
    expect(gradeWriteInAnswer("WW2 veterans", "World War II veterans")).toBe(true);
  });

  // A bare surname alias ("Hamilton", "Lincoln") is still a part of another answer that holds it, not a different person.
  it("keeps a surname alias as a part of a longer answer", async () => {
    const lewis = await explainWriteInAnswerMatchWithVariants("Hamilton", "Lewis Hamilton");
    expect(lewis.matched).toBe(true);
    expect(lewis.matchedBy).toBe("word_subset");
    expect(gradeWriteInAnswer("Lincoln", "Lincoln Memorial")).toBe(true);
    expect(gradeWriteInAnswer("Washington", "Washington D.C.")).toBe(true);
  });

  it("still credits a part of the answer that names it", () => {
    expect(gradeWriteInAnswer("Vesuvius", "Mount Vesuvius")).toBe(true);
    expect(gradeWriteInAnswer("York", "New York")).toBe(true);
    expect(gradeWriteInAnswer("Nixon", "Richard Nixon")).toBe(true);
    expect(gradeWriteInAnswer("Oilers", "Edmonton Oilers")).toBe(true);
    expect(gradeWriteInAnswer("Moe's", "Moe's Tavern")).toBe(true);
    expect(gradeWriteInAnswer("Louisiana", "Louisiana Purchase")).toBe(true);
    expect(gradeWriteInAnswer("Pacific", "Pacific Ocean")).toBe(true);
    expect(gradeWriteInAnswer("Notre Dame", "Notre-Dame Cathedral")).toBe(true);
  });
});
