import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  getLiveShowdownState: vi.fn(),
  gradeLiveShowdownSubmission: vi.fn(),
  trackLiveShowdownQuestionExposure: vi.fn(),
  loadLivePlayerTotal: vi.fn(),
  payLiveTriviaPoints: vi.fn(),
}));

vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    from: mocks.from,
  },
}));

vi.mock("@/lib/liveShowdownEngine", () => ({
  getLiveShowdownState: mocks.getLiveShowdownState,
  loadLivePlayerTotal: mocks.loadLivePlayerTotal,
  payLiveTriviaPoints: mocks.payLiveTriviaPoints,
}));

vi.mock("@/lib/liveShowdownGrading", () => ({
  normalizeWriteInForStorage: (value: string) => String(value ?? "").trim().toLowerCase(),
}));

vi.mock("@/lib/liveTriviaJudging", () => ({
  gradeLiveShowdownSubmission: mocks.gradeLiveShowdownSubmission,
}));

vi.mock("@/lib/liveShowdown", () => ({
  trackLiveShowdownQuestionExposure: mocks.trackLiveShowdownQuestionExposure,
}));

import { submitLiveShowdownAnswer } from "@/lib/liveShowdownSubmission";

function makeQuery<T>(result: T) {
  const query = {
    ...result,
    eq: vi.fn(),
    limit: vi.fn(),
    maybeSingle: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    select: vi.fn(),
  };
  query.eq.mockReturnValue(query);
  query.limit.mockReturnValue(query);
  query.maybeSingle.mockReturnValue(query);
  query.insert.mockReturnValue(query);
  query.update.mockReturnValue(query);
  query.select.mockReturnValue(query);
  return query;
}

describe("submitLiveShowdownAnswer", () => {
  beforeEach(() => {
    mocks.from.mockReset();
    mocks.getLiveShowdownState.mockReset();
    mocks.gradeLiveShowdownSubmission.mockReset();
    mocks.trackLiveShowdownQuestionExposure.mockReset();
    mocks.loadLivePlayerTotal.mockReset();
    mocks.payLiveTriviaPoints.mockReset();
  });

  /** An answer already saved, and question 7 of round 2 on now. */
  const withSaved = (submitted: string | null, question = { slug: "q", options: ["Correct Answer"] }) => {
    const inserted: unknown[] = [];
    mocks.getLiveShowdownState.mockResolvedValue({ isGameActive: true, scheduleId: "s1", occurrenceDate: "2026-06-17", currentRound: 2, currentQuestionIndex: 7, activePhase: "answering" });
    mocks.gradeLiveShowdownSubmission.mockResolvedValue({ isCorrect: false });
    const data: Record<string, unknown> = {
      users: { venue_id: "venue-1" }, trivia_schedules: { venue_id: "venue-1" }, trivia_session_questions: { question_id: question.slug },
      trivia_questions: { id: "id", ...question, correct_answer: 0, question_pool: "live_showdown" },
      live_showdown_answers: submitted === null ? null : { id: "a", submitted_answer: submitted, is_correct: true, points_awarded: 10 },
    };
    mocks.from.mockImplementation((table: string) => ({
      select: vi.fn(() => makeQuery({ data: data[table] ?? null, error: null })),
      insert: vi.fn((row: unknown) => (inserted.push(row), { error: null })),
    }));
    return inserted;
  };
  const send = (submittedAnswer: string, over: { scheduleId?: string; roundNumber?: number; questionIndex?: number } = {}) =>
    submitLiveShowdownAnswer({ userId: "user-1", venueId: "venue-1", scheduleId: "s1", roundNumber: 2, questionIndex: 7, submittedAnswer, ...over });

  it.each([
    ["an earlier question", { questionIndex: 6 }],
    ["the same question of an earlier round", { roundNumber: 1 }],
    ["another game", { scheduleId: "s0" }],
  ])("an answer to %s is refused, never saved for the question that is on now (C6)", async (_, over) => {
    const inserted = withSaved(null);
    await expect(send("Franklin", over)).rejects.toThrow("This question has ended.");
    expect(inserted).toEqual([]);
    expect(mocks.gradeLiveShowdownSubmission).not.toHaveBeenCalled();
    // The question that is on can still be answered.
    await expect(send("Adams")).resolves.toMatchObject({ alreadySubmitted: false, submittedAnswer: "Adams" });
    expect(inserted).toMatchObject([{ schedule_id: "s1", occurrence_date: "2026-06-17", round_number: 2, question_index: 7, submitted_answer: "Adams" }]);
  });

  it("a late forfeit never closes the question that is on now", async () => {
    const inserted = withSaved(null);
    await expect(send("__FORFEIT__", { questionIndex: 6 })).rejects.toThrow("This question has ended.");
    expect(inserted).toEqual([]);
    await expect(send("__FORFEIT__")).resolves.toMatchObject({ alreadySubmitted: false, submittedAnswer: "__FORFEIT__" });
    expect(inserted).toHaveLength(1);
  });

  it("the first answer stands, and is sent back as it was written", async () => {
    const inserted = withSaved("Franklin");
    await expect(send("__FORFEIT__")).resolves.toMatchObject({ alreadySubmitted: true, submittedAnswer: "Franklin", isCorrect: true, pointsAwarded: 10 });
    expect(inserted).toEqual([]);
  });

  it.each([
    ["how-many-wives", ["6", "Six"], "Six"],
    ["how-many-wives", ["Six"], "5"],
    ["penalty-kick", ["12 yards"], "12"],
  ])("a number answer isn't graded when it's sent: the closest is worked out later (%s, %j)", async (slug, options, typed) => {
    const inserted = withSaved(null, { slug, options });
    await expect(send(typed)).resolves.toMatchObject({ isCorrect: false, pointsAwarded: 0, pendingClosestGuess: true });
    expect(mocks.gradeLiveShowdownSubmission).not.toHaveBeenCalled();
    expect(inserted).toMatchObject([{ submitted_answer: typed, is_correct: false, points_awarded: 0 }]);
  });

  it("a name with a number in it is graded when it's sent", async () => {
    withSaved(null, { slug: "1984-classic", options: ["1984", "Nineteen Eighty-Four"] });
    await expect(send("1983")).resolves.toMatchObject({ isCorrect: false, pendingClosestGuess: false });
    expect(mocks.gradeLiveShowdownSubmission).toHaveBeenCalledWith(expect.objectContaining({ correctTarget: "1984", acceptableTargets: ["Nineteen Eighty-Four"] }));
  });
});
