import { describe, expect, it } from "vitest";
import { liveVerdictKeyHash } from "@/lib/liveTriviaGradingLadder";
import { isFoldable, planFold, type FoldRow } from "@/lib/liveTriviaVerdictFold";

// Learn and fold (docs/admin-simplification-plan.md Phase 13 step 2, D14): only rulings two checks agree on (the judge
// plus the second check, or Andrew) join the canonical key, as in-place appends; everything else stays as the cache.

const PATH = "data/live-trivia/categories/geography.json";
const FILE = `{
  "categoryName": "Geography",
  "questions": [
    {
      "slug": "pompeii-volcano",
      "question": "Which volcano buried Pompeii?",
      "answer": "Mount Vesuvius",
      "answer_format": "write_in",
      "category": "Geography"
    },
    {
      "slug": "dc-hockey",
      "question": "Which NHL team plays in D.C.?",
      "answer": "Capitals",
      "acceptableAnswers": [
        "Caps"
      ],
      "answer_format": "write_in",
      "category": "Geography"
    }
  ]
}
`;

const POMPEII = liveVerdictKeyHash("Which volcano buried Pompeii?", "Mount Vesuvius");
const HOCKEY = liveVerdictKeyHash("Which NHL team plays in D.C.?", "Capitals");

const row = (over: Partial<FoldRow>): FoldRow => ({
  questionSlug: "pompeii-volcano", keyHash: POMPEII, normalizedAnswer: "vesuvio", promptVersion: 2,
  verdict: "correct", source: "ai", secondCheck: "agree", fold: null, ...over,
});

describe("planFold", () => {
  it("folds only rulings two checks agree on", () => {
    expect(isFoldable(row({}))).toBe(true);
    expect(isFoldable(row({ source: "admin", secondCheck: "disagree" }))).toBe(true);
    expect(isFoldable(row({ secondCheck: "disagree" }))).toBe(false);
    expect(isFoldable(row({ secondCheck: null }))).toBe(false);
    expect(isFoldable(row({ verdict: "incorrect" }))).toBe(false);
    expect(isFoldable(row({ fold: "folded" }))).toBe(false);
  });

  it("appends agreed forms in place, holds the rest, and changes nothing else in the file", () => {
    const rows = [
      row({}),
      row({ normalizedAnswer: "vesuvious", source: "admin", secondCheck: "disagree" }),
      row({ normalizedAnswer: "etna", secondCheck: "disagree" }),
      row({ normalizedAnswer: "stromboli", secondCheck: null }),
      row({ normalizedAnswer: "old form", keyHash: "0".repeat(32) }),
      row({ questionSlug: "retired-question" }),
      row({ questionSlug: "dc-hockey", keyHash: HOCKEY, normalizedAnswer: "washington capitals" }),
      row({ questionSlug: "dc-hockey", keyHash: HOCKEY, normalizedAnswer: "caps" }),
    ];
    const plan = planFold(new Map([[PATH, FILE]]), rows);
    expect(plan.outcomes.map((o) => [o.row.normalizedAnswer, o.result, o.reason])).toEqual([
      ["vesuvio", "added", undefined],
      ["vesuvious", "added", undefined],
      ["old form", "held", "reworded"],
      ["vesuvio", "held", "gone"],
      ["washington capitals", "held", "widens"],
      ["caps", "already", undefined],
    ]);
    const text = plan.files.get(PATH)!;
    const before = JSON.parse(FILE);
    before.questions[0].acceptableAnswers = ["vesuvio", "vesuvious"];
    expect(JSON.parse(text)).toEqual(before);
    // The other entry's bytes are untouched.
    expect(text.slice(text.indexOf('"slug": "dc-hockey"'))).toBe(FILE.slice(FILE.indexOf('"slug": "dc-hockey"')));
  });

  // CR-D.1 (F-D4): rulings are stored and compared in the light form, never the grader's alias-rewritten one.
  it("compares the key in the light form: never 'alexander hamilton' for Lewis Hamilton", () => {
    const f1 = (answers: string[]) => `{
  "categoryName": "Sports",
  "questions": [
    {
      "slug": "f1-champion",
      "question": "Which British driver has won seven F1 titles?",
      "answer": "Lewis Hamilton",${answers.length ? `\n      "acceptableAnswers": ${JSON.stringify(answers)},` : ""}
      "answer_format": "write_in",
      "category": "Sports"
    }
  ]
}
`;
    const F1 = liveVerdictKeyHash("Which British driver has won seven F1 titles?", "Lewis Hamilton");
    const hamilton = row({ questionSlug: "f1-champion", keyHash: F1, normalizedAnswer: "hamilton" });
    const sports = "data/live-trivia/categories/sports.json";

    const fresh = planFold(new Map([[sports, f1([])]]), [hamilton]);
    expect(fresh.outcomes).toHaveLength(1);
    for (const text of fresh.files.values()) {
      expect(text).not.toContain("alexander");
      expect(JSON.parse(text).questions[0].acceptableAnswers ?? []).toEqual(
        fresh.outcomes[0].result === "added" ? ["hamilton"] : [],
      );
    }

    const held = planFold(new Map([[sports, f1(["Hamilton"])]]), [hamilton]);
    expect(held.outcomes.map((o) => o.result)).toEqual(["already"]);
    expect(held.files.size).toBe(0);
  });

  it("writes nothing when nothing is added", () => {
    const plan = planFold(new Map([[PATH, FILE]]), [row({ questionSlug: "dc-hockey", keyHash: HOCKEY, normalizedAnswer: "caps" })]);
    expect(plan.files.size).toBe(0);
  });
});
