import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { hapticForAnimation } from "@/lib/nativeHaptics";
import type { LiveClosestGuess } from "@/lib/liveTriviaShared";
import { closestGuessLine, liveTriviaReaction, liveTriviaVerdict, ownGuess, type SubmissionResult } from "@/lib/liveTriviaVerdict";

const result = (over: Partial<SubmissionResult> = {}): SubmissionResult => ({ isCorrect: false, submittedAnswer: "Franklin", pointsAwarded: 0, pendingClosestGuess: false, ...over });
const guess = (over: Partial<LiveClosestGuess> = {}): LiveClosestGuess => ({ outcome: "closest", exact: false, tied: false, winners: ["Jess"], winningGuess: "1,450", ...over });

describe("how a question ended", () => {
  it.each([
    ["right", result({ isCorrect: true }), "right", "LIVE_TRIVIA_CORRECT"],
    ["wrong", result(), "wrong", "LIVE_TRIVIA_WRONG"],
    ["exact on a closest-guess question", result({ isCorrect: true, closestGuess: guess({ outcome: "exact", exact: true }) }), "right", "LIVE_TRIVIA_CORRECT"],
    ["closest", result({ isCorrect: true, closestGuess: guess() }), "closest", "LIVE_TRIVIA_CLOSEST"],
    ["not the closest", result({ closestGuess: guess({ outcome: "not_closest" }) }), "not_closest", null],
    ["not settled yet", result({ pendingClosestGuess: true }), "checking", null],
    ["forfeited", result({ submittedAnswer: "__FORFEIT__" }), "forfeited", null],
    ["no answer", undefined, "no_answer", null],
  ] as const)("%s", (_, given, verdict, reaction) => {
    expect(liveTriviaVerdict(given)).toBe(verdict);
    expect(liveTriviaReaction(verdict, 1)).toBe(reaction);
  });
  it("an answer still on its way isn't 'No answer'", () => {
    expect(liveTriviaVerdict(undefined, true)).toBe("checking");
  });
  it("three in a row is a streak, and closest beats it", () => {
    expect([liveTriviaReaction("right", 2), liveTriviaReaction("right", 3), liveTriviaReaction("closest", 3), liveTriviaReaction("wrong", 0)]).toEqual([
      "LIVE_TRIVIA_CORRECT", "LIVE_TRIVIA_STREAK", "LIVE_TRIVIA_CLOSEST", "LIVE_TRIVIA_WRONG",
    ]);
  });
  it("a win on the closest guess buzzes like a right answer", () => {
    expect(hapticForAnimation("LIVE_TRIVIA_CLOSEST")).toBe("success");
  });
});

describe("who was closest, in words", () => {
  it.each([
    [guess(), "Jess", ""],
    [guess({ tied: true, winners: ["Jess", "Sam"] }), "sam", "Tied with Jess"],
    [guess({ outcome: "not_closest" }), "Sam", "Jess was closest: 1,450"],
    [guess({ outcome: "not_closest", tied: true, winners: ["Jess", "Sam"], winningGuess: "1,450 and 1,550" }), "Andrew", "Jess and Sam were closest: 1,450 and 1,550"],
    [guess({ outcome: "not_closest", exact: true }), "Sam", "Jess got it exactly"],
    [guess({ outcome: "exact", exact: true }), "Jess", ""],
    [guess({ outcome: "not_closest", exact: true, tied: true, winners: ["A", "B", "C", "D", "E"] }), "Sam", "A, B and 3 others got it exactly"],
  ])("%#", (given, viewer, words) => expect(closestGuessLine(given, viewer)).toBe(words));
  it("their own guess is written like the answer", () => {
    expect([ownGuess("1450", "1,500"), ownGuess("1910", "1912"), ownGuess("about 1450", "1,500")]).toEqual(["1,450", "1910", "about 1450"]);
  });
});

describe("the name, and no jokes (H6, H13)", () => {
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(join(dir, entry.name)) : /\.tsx?$/.test(entry.name) ? [join(dir, entry.name)] : []));
  it("no player screen calls it Showdown, or has an emcee", () => {
    const screens = [
      "app/trivia", "components/live-trivia", "components/animations", "components/trivia", "components/venue", "components/social-share", "lib/socialShare",
      "app/api/trivia/live/submit-answer",
    ].flatMap(files);
    expect(screens.length).toBeGreaterThan(30);
    // The word by itself is on a screen; inside a name (LiveShowdownPage, live_showdown) it isn't.
    // venueHubShared.tsx reads it, in the titles of old schedules, to take it away.
    const bad = screens.filter((file) => !file.endsWith("venueHubShared.tsx") && /\b(live|trivia) showdown\b|\bemcee\b/i.test(readFileSync(file, "utf8")));
    expect(bad).toEqual([]);
  });
});
