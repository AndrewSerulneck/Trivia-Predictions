// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { afterLeaving, forfeitMessage, liveTriviaGame, recallLiveTrivia, rememberLiveTrivia, type QuestionStatus } from "@/lib/liveTriviaPresence";

// The plan's table of leaving and coming back (docs/live-trivia-phone-hierarchy-plan.md, Phase 3 A), a row at a time.
const LEFT_AT = 1_000_000;
const back = (seconds: number, over: { status?: QuestionStatus; key?: string; endsIn?: number } = {}) => {
  const now = LEFT_AT + seconds * 1000;
  return afterLeaving({
    left: { key: "s1:1:4", status: over.status ?? "open", at: LEFT_AT }, backAt: now, now, key: over.key ?? "s1:1:4", endsAt: LEFT_AT + (over.endsIn ?? 40) * 1000,
  });
};

describe("leaving a question", () => {
  it("answered, or the answer still sending: nothing, however long", () => {
    for (const status of ["answered", "sending"] as const) for (const seconds of [1, 20, 600]) expect(back(seconds, { status })).toBe("stay");
  });
  it("not answered, five seconds or less: carries on", () => {
    expect([back(1), back(5)]).toEqual(["stay", "stay"]);
  });
  it("not answered, longer, the question still on: forfeited", () => {
    expect([back(5.1), back(39)]).toEqual(["forfeit", "forfeit"]);
  });
  it("not answered, and it's a later question now: nothing is sent, which would forfeit the later one", () => {
    expect(back(90, { key: "s1:1:5", endsIn: 130 })).toBe("missed");
  });
  it("the phone still shows the old question after a freeze: the clock says it's over", () => {
    expect(back(90)).toBe("missed");
  });
  it("back while its answer is showing: missed, not sent", () => {
    expect(back(45, { endsIn: -1 })).toBe("missed");
  });
  it("left during an answer or a break, or already forfeited: nothing", () => {
    expect([back(60, { status: "none" }), back(60, { status: "forfeited" })]).toEqual(["stay", "stay"]);
  });
  it("a page that loads slowly doesn't count as being away", () => {
    const left = { key: "s1:1:4", status: "open" as const, at: LEFT_AT };
    expect(afterLeaving({ left, backAt: LEFT_AT + 1_000, now: LEFT_AT + 30_000, key: left.key, endsAt: LEFT_AT + 40_000 })).toBe("stay");
    // A reload begins to load before the old page is gone.
    expect(afterLeaving({ left, backAt: LEFT_AT - 300, now: LEFT_AT + 30_000, key: left.key, endsAt: LEFT_AT + 40_000 })).toBe("stay");
  });
  it("the message fits where they are", () => {
    expect([forfeitMessage(true), forfeitMessage(false)]).toEqual(["Stay in the app until you've answered.", "Stay on this page until you've answered."]);
  });
});

describe("what the phone remembers", () => {
  const tonight = liveTriviaGame("u1", { isGameActive: true, scheduleId: "s1", occurrenceDate: "2027-01-12" });
  beforeEach(() => localStorage.clear());

  it("being in the game, the question they left, and the last answer", () => {
    expect(recallLiveTrivia(tonight)).toBeNull();
    rememberLiveTrivia(tonight);
    expect(recallLiveTrivia(tonight)).toEqual({ game: tonight, leaving: null, last: null });
    rememberLiveTrivia(tonight, { last: { key: "k", status: "answered", text: "Franklin" } });
    rememberLiveTrivia(tonight, { leaving: { key: "k2", at: 5 } });
    expect(recallLiveTrivia(tonight)).toEqual({ game: tonight, leaving: { key: "k2", at: 5 }, last: { key: "k", status: "answered", text: "Franklin" } });
  });
  it("nothing of another player, or of next week's game", () => {
    rememberLiveTrivia(tonight);
    const nextWeek = liveTriviaGame("u1", { isGameActive: true, scheduleId: "s1", occurrenceDate: "2027-01-19" });
    expect(recallLiveTrivia(liveTriviaGame("u2", { isGameActive: true, scheduleId: "s1", occurrenceDate: "2027-01-12" }))).toBeNull();
    expect(recallLiveTrivia(nextWeek)).toBeNull();
    rememberLiveTrivia(nextWeek);
    expect(recallLiveTrivia(tonight)).toBeNull();
  });
  it("nothing without a game, and nonsense or no storage is no memory", () => {
    expect(liveTriviaGame("u1", { isGameActive: false, scheduleId: "s1" })).toBe("");
    rememberLiveTrivia("");
    expect(localStorage).toHaveLength(0);
    for (const kept of ["{", "7", JSON.stringify({ game: tonight, leaving: 4, last: { key: 1 } })]) {
      localStorage.setItem("tp:live-trivia-game", kept);
      expect(recallLiveTrivia(tonight)?.last ?? null).toBeNull();
    }
    const get = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    expect(recallLiveTrivia(tonight)).toBeNull();
    expect(() => rememberLiveTrivia(tonight)).not.toThrow();
    get.mockRestore();
  });
});
