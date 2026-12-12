import { describe, expect, it } from "vitest";
import {
  ANSWER_AUDIT, AuditWriteError, appendAcceptableAnswers, auditItems, confirmPrompt, existingWidening, findTwins,
  proposePrompt, readConfirmations, readProposals, screenForm, type AuditItem,
} from "@/lib/liveTriviaAnswerAudit";

// docs/admin-simplification-plan.md Phase 11: the answer-key audit. A form added to the key pays every player who types
// it, so nothing here may add what the grader would stretch to a wrong answer, or touch any other byte of the JSON.

const item = (answers: string[], extra: Partial<AuditItem> = {}): AuditItem => ({
  slug: "q", file: "f.json", category: "History", question: "Q?", answers, picture: false, ...extra,
});
const dataOf = (prompt: string) => JSON.parse(prompt.slice(prompt.lastIndexOf("\nDATA\n") + 6)) as unknown;

describe("the key as the audit reads it", () => {
  it("puts the official answer first and drops a repeat of it", () => {
    const [read] = auditItems([{ file: "a.json", json: { questions: [
      { slug: "s", question: " Q? ", answer: "Ronald", acceptableAnswers: ["ronald", "Ronald McDonald"], category: "TV", imageUrl: "" },
    ] } }]);
    expect(read).toEqual({ slug: "s", file: "a.json", category: "TV", question: "Q?", answers: ["Ronald", "Ronald McDonald"], picture: false });
  });
});

describe("screening a proposed form", () => {
  it("adds a new name for the same thing", () => {
    expect(screenForm(item(["Malapropism"]), "Dogberryism").screen).toBe("add");
  });
  it("skips what the grader already accepts", () => {
    expect(screenForm(item(["Mount Vesuvius"]), "Vesuvius").screen).toBe("redundant");
    expect(screenForm(item(["Richard Nixon"]), "Nixon").screen).toBe("redundant");
  });
  it("holds a form that would let a shorter, wrong answer score", () => {
    expect(screenForm(item(["Capitals"]), "Washington Capitals")).toEqual({ screen: "widens", widens: ["Washington"] });
    expect(screenForm(item(["Ronald"]), "Ronald McDonald")).toEqual({ screen: "widens", widens: ["McDonald"] });
  });
  it("never adds to a closest-guess question, a blank, the key itself or an overlong form", () => {
    expect(screenForm(item(["1215"]), "twelve fifteen").screen).toBe("invalid");
    expect(screenForm(item(["Paris"]), "  ").screen).toBe("invalid");
    expect(screenForm(item(["Paris"]), "paris").screen).toBe("invalid");
    expect(screenForm(item(["Paris"]), "x".repeat(ANSWER_AUDIT.maxChars + 1)).screen).toBe("invalid");
  });
});

describe("prompts", () => {
  it("send only question, key and the picture flag, never a slug or file", () => {
    const prompt = proposePrompt([item(["Paris"], { slug: "secret-slug", picture: true })]);
    expect(prompt).not.toContain("secret-slug");
    expect(dataOf(prompt)).toEqual([{ id: 0, question: "Q?", key: ["Paris"], picture: true }]);
    expect(dataOf(confirmPrompt([{ item: item(["Paris"]), form: "Paree" }]))).toEqual([
      { id: 0, question: "Q?", key: ["Paris"], proposed: "Paree" },
    ]);
  });
});

describe("reading replies", () => {
  const batch = [item(["A"], { slug: "a" }), item(["B"], { slug: "b" })];
  it("keeps one well-formed result per known id", () => {
    const read = readProposals({ items: [
      { id: 0, additions: ["x", "y", "z", "w", "v"], key: "right", ambiguous: false, note: "" },
      { id: 0, additions: ["dup"], key: "right", ambiguous: false, note: "" },
      { id: 7, additions: [], key: "right", ambiguous: false, note: "" },
      { id: 1, additions: [], key: "maybe", ambiguous: false, note: "" },
    ] }, batch);
    expect(read).toEqual([{ slug: "a", additions: ["x", "y", "z", "w"], key: "right", ambiguous: false, note: "" }]);
    expect(readProposals({ nope: 1 }, batch)).toBeNull();
  });
  it("reads confirmations by id", () => {
    expect([...readConfirmations({ items: [{ id: 0, accept: true }, { id: 3, accept: true }, { id: 1, accept: "yes" }] }, 2)!])
      .toEqual([[0, true]]);
  });
});

describe("near-duplicate questions", () => {
  const a = item(["Ronald"], { slug: "a", question: "On It's Always Sunny in Philadelphia, what is Mac's real first name?" });
  const b = item(["Ronald", "Ron"], { slug: "b", question: "In It's Always Sunny in Philadelphia, Mac's real first name is what?" });
  it("offers each side the other's extra answers", () => {
    expect(findTwins([a, b]).map((t) => [t.a.slug, t.b.slug, t.forA, t.forB])).toEqual([["a", "b", ["Ron"], []]]);
  });
  it("ignores picture questions, whose shared text means nothing", () => {
    expect(findTwins([{ ...a, picture: true }, b])).toEqual([]);
  });
  it("lists accepted answers that let a shorter answer score", () => {
    expect(existingWidening(item(["Batman", "Bruce Wayne"]))).toEqual([{ form: "Bruce Wayne", widens: ["Bruce", "Wayne"] }]);
  });
});

describe("writing the JSON", () => {
  const file = `{
  "categoryName": "X",
  "questions": [
    {
      "slug": "one",
      "question": "Caf\\u00e9?",
      "answer": "Mount Vesuvius",
      "category": "X"
    },
  {
      "slug": "two",
      "question": "Q2",
      "answer": "Ronald",
      "acceptableAnswers": [
        "Ronald",
        "Ron"
      ],
      "category": "X"
    }
  ]
}`;

  it("appends to an existing list and creates one after the answer, changing no other byte", () => {
    const out = appendAcceptableAnswers(file, new Map([["one", ["Mt. Vesuvius"]], ["two", ["Ronnie"]]]));
    expect(out).toBe(file
      .replace(`"answer": "Mount Vesuvius",`, `"answer": "Mount Vesuvius",\n      "acceptableAnswers": [\n        "Mt. Vesuvius"\n      ],`)
      .replace(`"Ron"\n      ]`, `"Ron",\n        "Ronnie"\n      ]`));
    expect(JSON.parse(out).questions[1].acceptableAnswers).toEqual(["Ronald", "Ron", "Ronnie"]);
  });

  it("is a no-op for forms already there, and refuses an unknown slug", () => {
    expect(appendAcceptableAnswers(file, new Map([["two", ["Ron"]]]))).toBe(file);
    expect(() => appendAcceptableAnswers(file, new Map([["three", ["x"]]]))).toThrow(AuditWriteError);
  });

  it("escapes what it writes", () => {
    const out = appendAcceptableAnswers(file, new Map([["one", ['Vesuvius "the mountain"']]]));
    expect(JSON.parse(out).questions[0].acceptableAnswers).toEqual(['Vesuvius "the mountain"']);
  });
});
