import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  answerInQuestion, applyKeyFixes, backedSources, checkPrompt, decide, fixItems, fixPrompt, fixReport, needsCheck, numberRecords,
  readFix, validRecord, type FixItem, type FixReply, type KeyFixRecord,
} from "@/lib/liveTriviaKeyFixes";

// Admin simplification Phase 11.3: fact-checked fixes for the Live questions Phase 11 flagged. Nothing changes the JSON.
const require = createRequire(import.meta.url);
const { normalizeAndValidate } = require("../scripts/import-trivia-questions.cjs") as { normalizeAndValidate: (rows: unknown[], options: { liveMode: boolean }) => unknown };

const item = (over: Partial<FixItem> = {}): FixItem => ({
  slug: "james-joyce-ulysses", file: "art-literature.json", category: "Art, Literature and Comics", difficulty: "medium",
  question: "Which Nobel Prize-winning Irish author wrote Ulysses?", answer: "James Joyce", acceptableAnswers: [],
  answers: ["James Joyce"], picture: false, flags: ["wrong"], notes: ["Joyce never won the Nobel Prize."], imageUrl: null, expiresOn: null,
  ...over,
});
const SOURCE = "https://en.wikipedia.org/wiki/James_Joyce";
const reply = (over: Partial<FixReply> = {}): FixReply => ({
  verdict: "question_wrong", fix: "reword", newQuestion: "Which Irish author wrote the novel Ulysses?", newAnswer: "", addAnswers: [],
  sources: [SOURCE], why: "Joyce never won the Nobel Prize.", ...over,
});
const ok = { ok: true, sources: [SOURCE], why: "True and fair." };

describe("Live key fixes", () => {
  it("proposes a sourced reword both checks agree on, and only then", () => {
    const first = decide(item(), reply(), [`${SOURCE}?utm_source=openai`], null, normalizeAndValidate);
    expect(first).toMatchObject({ status: "undecided", reason: "Second check not run." });
    expect(needsCheck(item(), reply(), [SOURCE], normalizeAndValidate)).toBe(true);
    expect(decide(item(), reply(), [SOURCE], ok, normalizeAndValidate)).toMatchObject({
      status: "proposed", after: { question: "Which Irish author wrote the novel Ulysses?", answer: "James Joyce", acceptableAnswers: [] },
    });
    expect(decide(item(), reply(), [SOURCE], { ...ok, ok: false, why: "Still wrong." }, normalizeAndValidate))
      .toMatchObject({ status: "undecided", reason: "Second check: Still wrong." });
  });

  it("refuses a reword that gives its answer away, and never asks the second check about it", () => {
    for (const newQuestion of ["Which Irish author, James Joyce, wrote Ulysses?", "Which Irish author named Joyce wrote Ulysses?"]) {
      const r = reply({ newQuestion });
      expect(decide(item(), r, [SOURCE], ok, normalizeAndValidate)).toMatchObject({ status: "undecided" });
      expect(decide(item(), r, [SOURCE], ok, normalizeAndValidate).reason).toMatch(/gives its answer away/);
      expect(needsCheck(item(), r, [SOURCE], normalizeAndValidate)).toBe(false);
    }
    // A run the question already held isn't the fix's doing (either-or questions name their answer by design).
    const eitherOr = item({ question: "Which country is bigger by total land area: Turkey or Chile?", answer: "Turkey", answers: ["Turkey"] });
    expect(answerInQuestion("Which country is bigger by land area: Turkey or Chile?", eitherOr.answers, eitherOr.question)).toBeNull();
  });

  it("holds an added answer that would also give points for a shorter one", () => {
    const capitals = item({ slug: "nhl-dc", category: "Sports", question: "Which NHL team plays in D.C.?", answer: "Capitals", answers: ["Capitals"], flags: ["ambiguous"] });
    const r = reply({ verdict: "ambiguous", fix: "add", newQuestion: "", addAnswers: ["Washington Capitals"] });
    const decision = decide(capitals, r, [SOURCE], ok, normalizeAndValidate);
    expect(decision.status).toBe("undecided");
    expect(decision.held).toEqual(["Washington Capitals"]);
    expect(needsCheck(capitals, r, [SOURCE], normalizeAndValidate)).toBe(false);
    // A form the grader already takes needs no change at all.
    expect(decide(item({ flags: ["ambiguous"] }), reply({ verdict: "ambiguous", fix: "add", newQuestion: "", addAnswers: ["Joyce"] }), [SOURCE], null, normalizeAndValidate).status).toBe("no-change");
  });

  it("leaves a fix undecided when no page the search read backs it", () => {
    expect(decide(item(), reply({ sources: [] }), [SOURCE], ok, normalizeAndValidate).reason).toBe("No source the search actually read.");
    expect(decide(item(), reply({ sources: ["https://made-up.example/joyce"] }), [SOURCE], ok, normalizeAndValidate).status).toBe("undecided");
    expect(backedSources([`${SOURCE}/#Life`, "https://x.example"], [`http://EN.wikipedia.org/wiki/James_Joyce?utm_medium=x`])).toEqual([`${SOURCE}/#Life`]);
  });

  it("settles a false alarm only when the second check agrees, and never calls an unsure one settled", () => {
    const none = reply({ verdict: "key_right", fix: "none", newQuestion: "" });
    expect(decide(item(), none, [], ok, normalizeAndValidate).status).toBe("no-change");
    expect(decide(item(), none, [], { ...ok, ok: false }, normalizeAndValidate).status).toBe("undecided");
    expect(needsCheck(item(), reply({ verdict: "unsure", fix: "none", newQuestion: "" }), [], normalizeAndValidate)).toBe(false);
  });

  it("checks a new answer and its forms, and drops the old key's forms", () => {
    const morrison = item({ slug: "first-african-woman-nobel", question: "Who was the first African woman to win the Nobel Prize in Literature?",
      answer: "Toni Morrison", acceptableAnswers: ["Morrison"], answers: ["Toni Morrison", "Morrison"] });
    const r = reply({ verdict: "key_wrong", fix: "answer", newQuestion: "", newAnswer: "Nadine Gordimer", addAnswers: ["Gordimer"] });
    expect(decide(morrison, r, [SOURCE], ok, normalizeAndValidate).after).toEqual({ question: morrison.question, answer: "Nadine Gordimer", acceptableAnswers: [] });
    expect(decide(morrison, reply({ ...r, newAnswer: "toni morrison" }), [SOURCE], ok, normalizeAndValidate).reason).toBe("The new answer is the old one.");
  });

  it("validates records: a proposed fix must say exactly what changes and cite a source", () => {
    const base: KeyFixRecord = {
      n: 1, slug: "a", file: "f.json", flags: ["wrong"], verdict: "question_wrong", fix: "reword",
      before: { question: "Q?", answer: "A", acceptableAnswers: [] }, after: { question: "Q2?", answer: "A", acceptableAnswers: [] },
      sources: [SOURCE], why: "w", check: ok, status: "proposed", reason: "", held: [],
    };
    expect(validRecord(base)).toBe(true);
    expect(validRecord({ ...base, sources: [] })).toBe(false);
    expect(validRecord({ ...base, after: base.before })).toBe(false);
    expect(validRecord({ ...base, fix: "none" })).toBe(false);
    expect(validRecord({ ...base, fix: "retire", after: base.after })).toBe(false);
    expect(validRecord({ ...base, fix: "retire", after: null })).toBe(true);
    expect(validRecord({ ...base, n: 0 })).toBe(false);
    expect(validRecord({ ...base, status: "undecided", fix: "none", sources: [], after: null })).toBe(true);
    expect(validRecord({ ...base, fix: "picture", before: { ...base.before, imageUrl: "https://x.example/a.jpg" }, after: { ...base.before, imageUrl: null } })).toBe(true);
  });

  it("merges a question's flags, skips the picture 'unsure' rows 11.2 settled, and drops a wrong picture without a call", () => {
    const files = [{ file: "g.json", json: { questions: [
      { slug: "a", question: "A?", answer: "X", difficulty: "easy" },
      { slug: "b", question: "B?", answer: "Y", imageUrl: "/maps/b.png" },
      { slug: "c", question: "C?", answer: "Z", imageUrl: "https://images.example/c.jpg" },
    ] } }];
    const base = [
      { slug: "a", file: "g.json", category: "Geography", question: "A?", answers: ["X"], picture: false },
      { slug: "b", file: "g.json", category: "Geography", question: "B?", answers: ["Y"], picture: true },
      { slug: "c", file: "g.json", category: "Geography", question: "C?", answers: ["Z"], picture: true },
    ];
    const found = fixItems(base, files, [
      { slug: "a", key: "wrong", ambiguous: true, note: "n1" }, { slug: "b", key: "unsure", ambiguous: false, note: "can't see it" },
    ], [{ slug: "c", verdict: "no", why: "Wrong mosque." }, { slug: "b", verdict: "yes", why: "fine" }]);
    expect(found.map((f) => [f.slug, f.flags])).toEqual([["a", ["wrong", "ambiguous"]], ["c", ["picture"]]]);
    const picture = decide(found[1]!, null, [], null, normalizeAndValidate);
    expect(picture).toMatchObject({ status: "proposed", after: { question: "C?", answer: "Z", imageUrl: null } });
  });

  it("numbers proposed fixes by kind, then undecided, then false alarms, and never puts the key in the report's links", () => {
    const rec = (slug: string, fix: KeyFixRecord["fix"], status: KeyFixRecord["status"], question = "Q?") => ({
      slug, file: "f", flags: [], verdict: "unsure" as const, fix, before: { question, answer: "A", acceptableAnswers: [] },
      after: fix === "retire" ? null : { question: `${question}!`, answer: "A", acceptableAnswers: [] }, sources: [SOURCE], why: "w", check: null, status, reason: "", held: [],
    });
    const out = numberRecords([rec("z", "none", "no-change"), rec("y", "reword", "undecided"), rec("x", "reword", "proposed", "Longer?"),
      rec("w", "reword", "proposed"), rec("v", "retire", "proposed")]);
    expect(out.map((r) => [r.n, r.slug])).toEqual([[1, "v"], [2, "w"], [3, "x"], [4, "y"], [5, "z"]]);
    const doc = fixReport(out, { spent: 1.5, calls: 10, searches: 15 });
    expect(doc).toContain("**3 fixes proposed**");
    expect(doc).toContain("## Retire (1)");
    expect(doc).toContain("## Undecided: your call (1)");
  });

  it("reads a reply's text fields without pasted citations, and refuses a broken one", () => {
    expect(readFix({ ...reply(), why: "Gordimer won in 1991. ([en.wikipedia.org](https://en.wikipedia.org/wiki/X?utm_source=openai))" })?.why).toBe("Gordimer won in 1991.");
    expect(readFix({ ...reply(), fix: "rewrite" })).toBeNull();
    expect(readFix({ ...reply(), sources: "x" })).toBeNull();
  });

  it("puts question data only in the prompts", () => {
    const p1 = fixPrompt(item(), "2026-12-12");
    expect(p1).toContain("Which Nobel Prize-winning Irish author wrote Ulysses?");
    expect(p1).toContain("Joyce never won the Nobel Prize.");
    const p2 = checkPrompt(item(), "reword", { question: "Which Irish author wrote the novel Ulysses?", answer: "James Joyce", acceptableAnswers: [] }, "2026-12-12");
    expect(p2).toContain('"after":{"question":"Which Irish author wrote the novel Ulysses?","key":["James Joyce"]}');
    // The second check is independent: it never sees the first check's reasoning.
    expect(p2).not.toContain("Joyce never won");
    expect(checkPrompt(item(), "retire", null, "2026-12-12")).toContain("retire");
  });
});

describe("key-fixes script", () => {
  it("makes no call and writes nothing on a dry run", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "key-fixes-"));
    const preload = path.join(dir, "no-network.mjs");
    const marker = path.join(dir, "called");
    fs.writeFileSync(preload, `import fs from "node:fs";\nglobalThis.fetch = async () => { fs.writeFileSync(${JSON.stringify(marker)}, "1"); throw new Error("network"); };\n`);
    const ledger = path.join(process.cwd(), "data", "live-trivia", "key-fixes-2026-12.jsonl");
    const before = fs.existsSync(ledger) ? fs.readFileSync(ledger, "utf8") : null;
    const out = spawnSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "--import", preload, "scripts/live-trivia-key-fixes.cjs"], {
      cwd: process.cwd(), encoding: "utf8", env: { PATH: process.env.PATH ?? "", OPENAI_API_KEY: "sk-test", NODE_ENV: "test" }, timeout: 60_000,
    });
    expect(out.status, out.stderr).toBe(0);
    expect(out.stdout).toContain("Nothing sent.");
    expect(fs.existsSync(marker)).toBe(false);
    expect(fs.existsSync(ledger) ? fs.readFileSync(ledger, "utf8") : null).toBe(before);
  }, 60_000);

  describe("Phase 11.4 apply", () => {
    const FILE = `{
  "categoryName": "Art",
  "questions": [
    {
      "slug": "joyce",
      "question": "Which Nobel Prize-winning Irish author wrote Ulysses?",
      "answer": "James Joyce",
      "answer_format": "write_in",
      "difficulty": "medium"
    },
  {
      "slug": "wimbledon",
      "question": "Who has the most Wimbledon singles titles?",
      "answer": "Roger Federer",
      "acceptableAnswers": [
        " Federer"
      ],
      "difficulty": "easy"
    },
    {
      "slug": "mosque",
      "question": "Which Istanbul mosque has six minarets?",
      "answer": "Blue Mosque",
      "acceptableAnswers": [],
      "imageUrl": "https://example.com/m.jpg",
      "imageCredit": "Someone"
    },
    {
      "slug": "retire-me",
      "question": "Old?",
      "answer": "Yes"
    }
  ]
}
`;
    const approval = { approved: true, approvedBy: "Andrew", approvedAt: "2026-12-12", approval: "I accept the fixes." };
    const rec = (over: Partial<KeyFixRecord>): KeyFixRecord => ({
      n: 1, slug: "joyce", file: "art.json", flags: ["wrong"], verdict: "question_wrong", fix: "reword",
      before: { question: "Which Nobel Prize-winning Irish author wrote Ulysses?", answer: "James Joyce", acceptableAnswers: [] },
      after: { question: "Which Irish author wrote Ulysses?", answer: "James Joyce", acceptableAnswers: [] },
      sources: [SOURCE], why: "x", check: null, status: "proposed", reason: "", held: [], ...approval, ...over,
    });
    const all = [
      rec({}),
      rec({ n: 2, slug: "wimbledon", fix: "answer", before: { question: "Who has the most Wimbledon singles titles?", answer: "Roger Federer", acceptableAnswers: ["Federer"] },
        after: { question: "Who has the most Wimbledon singles titles?", answer: "Martina Navratilova", acceptableAnswers: ["Navratilova"] } }),
      rec({ n: 3, slug: "mosque", fix: "picture", verdict: "picture", before: { question: "Which Istanbul mosque has six minarets?", answer: "Blue Mosque", acceptableAnswers: [], imageUrl: "https://example.com/m.jpg" },
        after: { question: "Which Istanbul mosque has six minarets?", answer: "Blue Mosque", acceptableAnswers: [], imageUrl: null } }),
      rec({ n: 4, slug: "retire-me", fix: "retire", before: { question: "Old?", answer: "Yes", acceptableAnswers: [] }, after: null }),
    ];

    it("changes only the key fields, drops the picture, removes a retired entry, and nothing else", () => {
      expect(all.every(validRecord)).toBe(true);
      const { text, applied } = applyKeyFixes(FILE, all, "art.json");
      expect(applied).toEqual(["joyce", "wimbledon", "mosque", "retire-me"]);
      const json = JSON.parse(text);
      expect(json.questions).toEqual([
        { slug: "joyce", question: "Which Irish author wrote Ulysses?", answer: "James Joyce", answer_format: "write_in", difficulty: "medium" },
        { slug: "wimbledon", question: "Who has the most Wimbledon singles titles?", answer: "Martina Navratilova", acceptableAnswers: ["Navratilova"], difficulty: "easy" },
        { slug: "mosque", question: "Which Istanbul mosque has six minarets?", answer: "Blue Mosque", acceptableAnswers: [] },
      ]);
      // Untouched lines keep their bytes (the odd indent included).
      expect(text).toContain(`  {\n      "slug": "wimbledon",`);
      expect(text).toContain(`"acceptableAnswers": [\n        "Navratilova"\n      ],`);
      // A second run is a no-op.
      const again = applyKeyFixes(text, all, "art.json");
      expect(again.text).toBe(text);
      expect(again.applied).toEqual([]);
    });

    it("refuses an unapproved record, a record for another file, or a key that changed since the list was made", () => {
      expect(() => applyKeyFixes(FILE, [rec({ approved: undefined })], "art.json")).toThrow(/not approved/);
      expect(() => applyKeyFixes(FILE, [rec({ status: "undecided" })], "art.json")).toThrow(/not approved/);
      expect(() => applyKeyFixes(FILE, [rec({})], "music.json")).toThrow(/belongs to art.json/);
      const stale = rec({ before: { question: "Something else?", answer: "James Joyce", acceptableAnswers: [] } });
      expect(() => applyKeyFixes(FILE, [stale], "art.json")).toThrow(/no longer holds/);
    });

    it("validates the approval fields", () => {
      expect(validRecord(rec({ approvedAt: "yesterday" }))).toBe(false);
      expect(validRecord(rec({ approval: " " }))).toBe(false);
      expect(validRecord(rec({ status: "undecided" }))).toBe(false);
      expect(validRecord(rec({ approved: undefined, approvedBy: undefined, approvedAt: undefined, approval: undefined }))).toBe(true);
    });
  });
});
