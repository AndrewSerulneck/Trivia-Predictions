import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  getLiveShowdownState: vi.fn(),
  gradeLiveShowdownSubmission: vi.fn(),
  trackLiveShowdownQuestionExposure: vi.fn(),
  applyChallengeCampaignPoints: vi.fn(),
}));

vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    from: mocks.from,
  },
}));

vi.mock("@/lib/liveShowdownEngine", () => ({
  getLiveShowdownState: mocks.getLiveShowdownState,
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

vi.mock("@/lib/challengeCampaigns", () => ({
  applyChallengeCampaignPoints: mocks.applyChallengeCampaignPoints,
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
    mocks.applyChallengeCampaignPoints.mockReset();
  });

  it("uses the server's active schedule slot when the client submits a stale schedule id", async () => {
    const insertedRows: Array<Record<string, unknown>> = [];

    mocks.getLiveShowdownState.mockResolvedValue({
      isGameActive: true,
      scheduleId: "schedule-active",
      scheduleTitle: "Live Showdown",
      scheduleTimezone: "America/New_York",
      scheduleStartTime: "2026-06-17T23:00:00.000Z",
      occurrenceDate: "2026-06-17",
      intermissionAdDelaySeconds: 10,
      lobbyAdEnabled: true,
      venueName: "Test Venue",
      totalRounds: 3,
      currentRound: 2,
      currentQuestionIndex: 7,
      activePhase: "answering",
      secondsRemaining: 20,
      activeQuestion: null,
      revealedAnswer: null,
      viewerResult: null,
      isFinalResultsWindow: false,
      currentRoundCategory: null,
      upcomingRoundNumber: 3,
      upcomingRoundCategory: null,
      leaderboard: null,
      viewerRank: null,
      viewerRoundByRound: null,
    });
    mocks.gradeLiveShowdownSubmission.mockResolvedValue({ isCorrect: false, source: "rules_fallback" });
    mocks.trackLiveShowdownQuestionExposure.mockResolvedValue(undefined);
    mocks.applyChallengeCampaignPoints.mockResolvedValue(null);

    mocks.from.mockImplementation((table: string) => {
      if (table === "users") {
        return {
          select: vi.fn(() => makeQuery({ data: { venue_id: "venue-1" }, error: null })),
        };
      }

      if (table === "trivia_schedules") {
        return {
          select: vi.fn(() => makeQuery({ data: { venue_id: "venue-1" }, error: null })),
        };
      }

      if (table === "trivia_session_questions") {
        return {
          select: vi.fn(() => makeQuery({ data: { question_id: "question-slug" }, error: null })),
        };
      }

      if (table === "trivia_questions") {
        return {
          select: vi.fn(() =>
            makeQuery({
              data: {
                id: "question-db-id",
                slug: "question-slug",
                options: ["Correct Answer"],
                correct_answer: 0,
                question_pool: "live_showdown",
              },
              error: null,
            })
          ),
        };
      }

      if (table === "live_showdown_answers") {
        return {
          select: vi.fn(() => makeQuery({ data: null, error: null })),
          insert: vi.fn((row: Record<string, unknown>) => {
            insertedRows.push(row);
            return { error: null };
          }),
          update: vi.fn(() => makeQuery({ error: null })),
        };
      }

      if (table === "user_seen_questions") {
        return {
          upsert: vi.fn(() => ({ error: null })),
        };
      }

      throw new Error(`Unexpected table: ${table}`);
    });

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    await expect(
      submitLiveShowdownAnswer({
        userId: "user-1",
        venueId: "venue-1",
        scheduleId: "schedule-stale",
        roundNumber: 2,
        questionIndex: 7,
        submittedAnswer: "Wrong Answer",
      })
    ).resolves.toMatchObject({
      accepted: true,
      alreadySubmitted: false,
      isCorrect: false,
    });

    expect(insertedRows).toHaveLength(1);
    expect(insertedRows[0]).toMatchObject({
      schedule_id: "schedule-active",
      occurrence_date: "2026-06-17",
      round_number: 2,
      question_index: 7,
      submitted_answer: "Wrong Answer",
    });
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("Client slot mismatch ignored")
    );

    warnSpy.mockRestore();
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
  const send = (submittedAnswer: string, questionIndex = 7) =>
    submitLiveShowdownAnswer({ userId: "user-1", venueId: "venue-1", scheduleId: "s1", roundNumber: 2, questionIndex, submittedAnswer });

  it("a late forfeit never closes the question that is on now", async () => {
    const inserted = withSaved(null);
    await expect(send("__FORFEIT__", 6)).rejects.toThrow("This question has ended.");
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
