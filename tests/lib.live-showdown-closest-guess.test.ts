import { beforeEach, describe, expect, it, vi } from "vitest";

// Who was closest is worked out on every refresh of every phone and the TV, at the same time (docs/live-trivia-phone-hierarchy-plan.md,
// Phase 3 B). These tests let the refreshes overtake each other at every database call, and hold to: the winner is never told
// anything but "won" or "not settled yet", and is paid once.

type Row = Record<string, unknown>;

const db = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  /** Every read and write of answers waits here, so a test decides whose turn it is. */
  turn: null as null | (() => Promise<void>),
  /** Also let the other tables' reads and writes be overtaken: two payments to one player. */
  everyTable: false,
  reads: 0,
  /** Says no to a read or a write, as a lost connection does. `columns` is what a read asked for. */
  fails: null as null | ((call: { table: string; isWrite: boolean; columns: string }) => boolean),
  campaign: vi.fn(),
}));

/** The most rows the real database sends back, without an error, whatever is asked for. */
const MAX_ROWS = 1_000;

vi.mock("server-only", () => ({}));
vi.mock("@/lib/challengeCampaigns", () => ({ applyChallengeCampaignPoints: db.campaign }));
// Only for the answers that are sent in: anything but "wrong" is right.
vi.mock("@/lib/liveTriviaJudging", () => ({ gradeLiveShowdownSubmission: async ({ submitted }: { submitted: string }) => ({ isCorrect: submitted !== "wrong" }) }));
vi.mock("@/lib/liveShowdown", () => ({ trackLiveShowdownQuestionExposure: async () => undefined }));
vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      const tests: Array<(row: Row) => boolean> = [];
      let patch: Row | null = null;
      let single = false;
      let columns = "";
      let orderedBy = "";
      let page: [number, number] | null = null;
      const run = async () => {
        if (db.turn && (db.everyTable ? ["live_showdown_answers", "users"].includes(table) : table === "live_showdown_answers")) await db.turn();
        if (db.fails?.({ table, isWrite: patch !== null, columns })) return { data: null, error: { message: "no connection" }, count: null };
        const hits = (db.tables[table] ?? []).filter((row) => tests.every((test) => test(row)));
        if (patch) hits.forEach((row) => Object.assign(row, patch));
        else if (table === "live_showdown_answers") db.reads += 1;
        // Pages of a list in no order can repeat a row and miss another.
        if (page && !orderedBy) throw new Error(`${table} was read in pages without an order`);
        if (orderedBy) hits.sort((a, b) => (String(a[orderedBy]) < String(b[orderedBy]) ? -1 : 1));
        const [from, to] = page ?? [0, Infinity];
        const data = hits.slice(from, Math.min(to + 1, from + MAX_ROWS)).map((row) => ({ ...row }));
        return { data: single ? data[0] ?? null : data, error: null, count: hits.length };
      };
      const query: Record<string, unknown> = {
        eq: (key: string, value: unknown) => (tests.push((row) => row[key] === value), query),
        is: (key: string, value: unknown) => (tests.push((row) => (row[key] ?? null) === value), query),
        in: (key: string, values: unknown[]) => (tests.push((row) => values.includes(row[key])), query),
        update: (values: Row) => ((patch = values), query),
        maybeSingle: () => ((single = true), query),
        insert: async (row: Row) => {
          if (db.turn) await db.turn();
          (db.tables[table] ??= []).push({ id: `new-${row.user_id}-${row.question_index}`, ...row });
          return { data: null, error: null };
        },
        select: (asked = "") => ((columns = asked), query),
        order: (key: string) => ((orderedBy = key), query),
        range: (from: number, to: number) => ((page = [from, to]), query),
        limit: () => query,
        then: (done: (value: unknown) => unknown, fail: (reason: unknown) => unknown) => run().then(done, fail),
      };
      return query;
    },
  },
}));

const { getLiveShowdownState } = await import("@/lib/liveShowdownEngine");
const { normalizeWriteInForStorage } = await import("@/lib/liveShowdownGrading");
const { submitLiveShowdownAnswer } = await import("@/lib/liveShowdownSubmission");

const START = Date.parse("2027-01-12T23:00:00Z");
/** Seconds into question 1. The answer is shown from 60 to 75. */
const at = (seconds: number) => START + seconds * 1000;

/** The engine remembers which rounds it has settled, so every game is a new one. */
let games = 0;
let schedule = "s0";

const answered = (user: string, text: string, over: Row = {}): Row => ({
  id: `a-${user}-${over.question_index ?? 1}`, user_id: user, schedule_id: schedule, occurrence_date: "2027-01-12", round_number: 1, question_index: 1,
  submitted_answer: text, normalized_answer: normalizeWriteInForStorage(text), is_correct: false, points_awarded: 0, ...over,
});
type Asked = string | { answer: string; accepted?: string[]; slug?: string };
/** `correct` is the answer to question 1, or to questions 1, 2, 3… */
const game = (answers: Row[], correct: Asked | Asked[] = "1,500") => {
  games += 1;
  schedule = `s${games}`;
  const questions = [correct].flat().map((asked, index) => ({ accepted: [], slug: `q${index + 1}`, ...(typeof asked === "string" ? { answer: asked } : asked) }));
  db.tables = {
    trivia_schedules: [{ id: schedule, title: "Tuesday", start_time: new Date(START).toISOString(), timezone: "America/New_York", recurring_type: "none", recurring_days: null, num_rounds: 1, venue_id: "v1", intermission_ad_delay_seconds: 10, lobby_ad_enabled: true }],
    trivia_session_questions: questions.map(({ slug }, index) => ({ id: `sq${index + 1}`, schedule_id: schedule, occurrence_date: "2027-01-12", question_id: slug, round_number: 1, question_index: index + 1 })),
    trivia_questions: questions.map(({ slug, answer, accepted }, index) => ({ id: `id${index + 1}`, slug, question: "How many?", options: [answer, ...accepted], correct_answer: 0, category: "History", difficulty: null, question_pool: "live_showdown", image_url: null })),
    live_showdown_answers: answers.map((row) => ({ ...row, schedule_id: schedule })),
    users: [["jess", "Jess"], ["sam", "Sam"], ["andrew", "Andrew"]].map(([id, username]) => ({ id, username, points: 100, venue_id: "v1" })),
    venues: [{ id: "v1", name: "The Tap Room" }],
  };
};
const refresh = async (user: string, seconds = 65) => {
  const state = await getLiveShowdownState(at(seconds), "v1", user);
  if (!state.isGameActive) throw new Error("no game");
  return state.viewerResult;
};
const points = (user: string) => db.tables.users.find((row) => row.id === user)?.points;

beforeEach(() => {
  db.turn = null;
  db.everyTable = false;
  db.reads = 0;
  db.fails = null;
  db.campaign.mockReset().mockResolvedValue(null);
});

/** Runs the refreshes together, letting one go at a time in an order made from `seed`. */
const together = async <T,>(seed: number, starts: Array<() => Promise<T>>): Promise<T[]> => {
  const waiting: Array<() => void> = [];
  db.turn = () => new Promise<void>((go) => waiting.push(go));
  let random = seed + 1;
  const all = starts.map((start) => start());
  let done = false;
  const results = Promise.all(all).finally(() => (done = true));
  while (!done) {
    await new Promise((next) => setImmediate(next));
    random = (random * 48_271) % 2_147_483_647;
    if (waiting.length) waiting.splice(random % waiting.length, 1)[0]();
  }
  db.turn = null;
  return results;
};

describe("closest guess", () => {
  it("never tells the winner they were wrong, whatever overtakes what, and pays them once", async () => {
    for (let seed = 0; seed < 150; seed += 1) {
      game([answered("jess", "1,450"), answered("sam", "900")]);
      const seen = await together(seed, [() => refresh("jess"), () => refresh("sam"), () => refresh("jess"), () => refresh("")]);
      for (const result of [seen[0], seen[2]]) expect([seed, result?.isCorrect || result?.pendingClosestGuess]).toEqual([seed, true]);
      expect([seed, points("jess"), points("sam")]).toEqual([seed, 110, 100]);
      expect(await refresh("jess")).toMatchObject({ isCorrect: true, pendingClosestGuess: false, pointsAwarded: 10 });
    }
  });

  it("a winner's flag is never false in the database, even for a moment", async () => {
    // Already paid, and marked wrong by an earlier version.
    game([answered("jess", "1,450", { points_awarded: 10, is_correct: true }), answered("sam", "900", { is_correct: true })]);
    const jess = db.tables.live_showdown_answers[0];
    const flags: unknown[] = [];
    db.turn = async () => void flags.push(jess.is_correct);
    await refresh("jess");
    expect(new Set(flags)).toEqual(new Set([true]));
    expect(db.tables.live_showdown_answers.map((row) => row.is_correct)).toEqual([true, false]);
    expect(points("jess")).toBe(100);
  });

  it("tells each player how it ended, by name only", async () => {
    game([answered("jess", "1450"), answered("sam", "900"), answered("andrew", "1550 maybe")]);
    await refresh("");
    const jess = await refresh("jess");
    expect(jess).toMatchObject({ isCorrect: true, pointsAwarded: 10, closestGuess: { outcome: "closest", tied: true, exact: false, winners: ["Andrew", "Jess"], winningGuess: "1,450 and 1,550" } });
    expect((await refresh("sam"))?.closestGuess).toEqual({ outcome: "not_closest", tied: true, exact: false, winners: ["Andrew", "Jess"], winningGuess: "1,450 and 1,550" });
    expect(JSON.stringify((await refresh("sam"))?.closestGuess)).not.toMatch(/a-jess|"jess"/);
  });

  it("an exact guess is exact, and the others are told so", async () => {
    game([answered("jess", "1500"), answered("sam", "1,400")]);
    await refresh("");
    expect(await refresh("jess")).toMatchObject({ isCorrect: true, closestGuess: { outcome: "exact", tied: false, exact: true, winners: ["Jess"], winningGuess: "1,500" } });
    expect(await refresh("sam")).toMatchObject({ isCorrect: false, pendingClosestGuess: false, closestGuess: { outcome: "not_closest", exact: true, winners: ["Jess"] } });
  });

  it("a year is written like the answer, without a comma", async () => {
    game([answered("jess", "1910")], "1912");
    await refresh("");
    expect((await refresh("jess"))?.closestGuess?.winningGuess).toBe("1910");
  });

  it("someone who didn't answer gets the names, and no answer of theirs", async () => {
    game([answered("jess", "1,450")]);
    await refresh("");
    expect(await refresh("sam")).toMatchObject({ submittedAnswer: "", isCorrect: false, pendingClosestGuess: false, closestGuess: { outcome: "not_closest", winners: ["Jess"] } });
    expect(await refresh("")).toBeNull();
  });

  it("a forfeit can't win, and nobody wins when nobody sent a number", async () => {
    game([answered("jess", "__FORFEIT__"), answered("sam", "no idea")]);
    expect(await refresh("sam")).toMatchObject({ isCorrect: false, pendingClosestGuess: false });
    expect((await refresh("sam"))?.closestGuess).toBeUndefined();
    expect([points("jess"), points("sam")]).toEqual([100, 100]);
  });

  it("nothing is said in the first two seconds: a last-second guess may still be on its way in", async () => {
    game([answered("jess", "1,450")]);
    expect(await refresh("jess", 60.5)).toMatchObject({ pendingClosestGuess: true, isCorrect: false, pointsAwarded: 0 });
    expect((await refresh("jess", 60.5))?.closestGuess).toBeUndefined();
    expect(points("jess")).toBe(100);
    expect(db.tables.live_showdown_answers).toMatchObject([{ points_awarded: 0, is_correct: false }]);
    expect((await refresh("jess", 62.1))?.closestGuess?.outcome).toBe("closest");
    expect(points("jess")).toBe(110);
  });

  it("a closer guess saved just after time runs out is the only one paid", async () => {
    game([answered("sam", "900")]);
    await refresh("sam", 60.1);
    await refresh("", 60.1);
    db.tables.live_showdown_answers.push(answered("jess", "1,450"));
    await refresh("", 62.1);
    expect([points("sam"), points("jess")]).toEqual([100, 110]);
    expect(await refresh("sam", 63)).toMatchObject({ isCorrect: false, pointsAwarded: 0, closestGuess: { outcome: "not_closest", winners: ["Jess"] } });
    expect(await refresh("jess", 63)).toMatchObject({ isCorrect: true, pointsAwarded: 10 });
  });

  it("shows what was paid, not 10", async () => {
    db.campaign.mockResolvedValue({ finalPoints: 20 });
    game([answered("jess", "1,450")]);
    expect(await refresh("jess")).toMatchObject({ pointsAwarded: 20 });
    expect(points("jess")).toBe(120);
  });

  it("reads the answers once", async () => {
    game([answered("jess", "1,450", { points_awarded: 10, is_correct: true }), answered("sam", "900")]);
    await refresh("sam");
    expect(db.reads).toBe(1);
  });

  it("an ordinary question has nothing to do with it", async () => {
    game([answered("jess", "paris", { is_correct: true, points_awarded: 10 })], "Paris");
    expect(await refresh("jess", 60.5)).toEqual({
      userId: "jess", scheduleId: schedule, roundNumber: 1, questionIndex: 1, submittedAnswer: "paris", isCorrect: true, pointsAwarded: 10, pendingClosestGuess: false,
    });
    expect(await refresh("sam")).toBeNull();
  });
});

describe("every number answer goes to the closest guess (H31)", () => {
  /** Who is paid, once the answer is settled. `guesses` are Jess's, Sam's and Andrew's. */
  const paid = async (correct: Asked, ...guesses: string[]) => {
    const players = ["jess", "sam", "andrew"];
    game(guesses.map((text, index) => answered(players[index], text)), correct);
    await refresh("");
    return players.filter((user) => points(user) === 110);
  };

  it.each<[Asked, string[], string[]]>([
    // Nobody has it: the nearest number wins, however the answer is written.
    ["6", ["5", "9"], ["jess"]],
    ["6", ["5", "7", "9"], ["jess", "sam"]],
    ["Six", ["five", "nine"], ["jess"]],
    ["12 yards", ["10", "20 yards"], ["jess"]],
    ["Four years", ["3 years", "ten"], ["jess"]],
    ["$4.56 million", ["5 million", "$1,000,000"], ["jess"]],
    ["0 K", ["5", "-273"], ["jess"]],
    // Decimals: 98.5 and 98.7 are as close as each other.
    ["98.6°F", ["98.5", "98.7", "99"], ["jess", "sam"]],
    ["3.14", ["3.13", "3.15"], ["jess", "sam"]],
    // Guesses in words.
    ["120 yards", ["one hundred twenty", "100"], ["jess"]],
    ["1912", ["nineteen eleven", "1900"], ["jess"]],
    ["1", ["0.5", ".9"], ["sam"]],
    // The unit alone is part of the answer, not the answer.
    ["12 yards", ["yards", "14"], ["sam"]],
    // Part of the answer in words isn't the answer (C5).
    [{ answer: "435", accepted: ["Four hundred thirty-five"] }, ["4", "434"], ["sam"]],
    [{ answer: "270", accepted: ["Two hundred seventy"] }, ["2", "two", "200"], ["andrew"]],
    [{ answer: "554", accepted: ["Five hundred fifty-four"] }, ["5", "five hundred"], ["sam"]],
    [{ answer: "120 yards", accepted: ["one hundred twenty yards"] }, ["100", "119"], ["sam"]],
    // "k" is thousands when the answer is (C10).
    ["238,900", ["240k", "5000"], ["jess"]],
    ["238,900", ["about 230 K miles", "250k", "200,000"], ["jess"]],
    ["100", ["10k", "300"], ["jess"]],
    // Amounts in words (C11).
    ["$4.56 million", ["half a million", "100,000"], ["jess"]],
    ["238,900", ["half a million", "900,000"], ["jess"]],
    ["120 yards", ["one twenty", "119"], ["jess"]],
    // A forfeit and "no idea" are no number, however small the answer is.
    ["2", ["__FORFEIT__", "no idea", "40"], ["andrew"]],
  ])("%j with %j pays %j", async (correct, guesses, winners) => {
    expect(await paid(correct, ...guesses)).toEqual(winners);
  });

  it.each<[Asked, string[], string[]]>([
    [{ answer: "6", accepted: ["Six"] }, ["six", "6", "7"], ["jess", "sam"]],
    ["100", ["one hundred", "101"], ["jess"]],
    // Right today, so still exact: only they win, though somebody else's number is nearer (H33).
    [{ answer: "23 pairs", accepted: ["23", "46", "46 total"] }, ["46", "22", "23"], ["jess", "andrew"]],
    [{ answer: "24", accepted: ["12 pairs", "24 ribs"] }, ["12 pairs", "25"], ["jess"]],
    [{ answer: "12 yards", accepted: ["11 meters"] }, ["11 meters", "13"], ["jess"]],
    ["98.6°F", ["98", "98.5"], ["jess"]],
    [{ answer: "435", accepted: ["Four hundred thirty-five"] }, ["four hundred and thirty five", "434"], ["jess"]],
    [{ answer: "3.14", accepted: ["Three point one four"] }, ["three point one four", "4"], ["jess"]],
    // Right without a number in it.
    [{ answer: "0", accepted: ["zero", "Nought", "Nil"] }, ["nil", "naught", "1"], ["jess", "sam"]],
  ])("%j with %j is exact for %j, and nobody else wins", async (correct, guesses, winners) => {
    expect(await paid(correct, ...guesses)).toEqual(winners);
    expect((await refresh(winners[0]))?.closestGuess).toMatchObject({ outcome: "exact", exact: true });
  });

  it("says who was closest in plain numbers", async () => {
    game([answered("jess", "five million"), answered("sam", "9")], "$4.56 million");
    await refresh("");
    expect((await refresh("sam"))?.closestGuess).toMatchObject({ outcome: "not_closest", winners: ["Jess"], winningGuess: "5,000,000" });
  });

  it("the phone is told it's a closest-guess question", async () => {
    const label = async (correct: Asked) => {
      game([], correct);
      const state = await getLiveShowdownState(at(10), "v1", "jess");
      return state.isGameActive ? state.activeQuestion?.isClosestGuess : null;
    };
    expect([await label("6"), await label("Six"), await label("12 yards"), await label("19th")]).toEqual([true, true, true, false]);
  });

  it("a name with a number in it is graded like any answer (H32)", async () => {
    game([answered("jess", "1983")], { answer: "1984", accepted: ["Nineteen Eighty-Four"], slug: "1984-classic" });
    expect(await refresh("jess")).toMatchObject({ isCorrect: false, pendingClosestGuess: false });
    expect((await refresh("jess"))?.closestGuess).toBeUndefined();
    expect(points("jess")).toBe(100);
  });

  it("is paid in the break too, by the same rules", async () => {
    game([answered("jess", "5"), answered("sam", "9"), second("sam", "46"), second("jess", "24")], ["Six", { answer: "23 pairs", accepted: ["46"] }]);
    expect(await board()).toEqual({ Jess: 10, Sam: 10 });
    expect([points("jess"), points("sam")]).toEqual([110, 110]);
  });
});

/** Questions 1 to 15 are over; the break runs from 1,125 to 1,650 seconds. */
const BREAK = 1_130;
const board = async (seconds = BREAK, state = getLiveShowdownState) => {
  const seen = await state(at(seconds), "v1", "");
  if (!seen.isGameActive) throw new Error("no game");
  return Object.fromEntries((seen.leaderboard ?? []).map((entry) => [entry.username, entry.totalPoints]));
};
const second = (user: string, text: string, over: Row = {}) => answered(user, text, { question_index: 2, ...over });

describe("a closest guess nobody was awake for", () => {
  it("is paid in the break, and the board in that same refresh has it", async () => {
    game([answered("jess", "1,450"), answered("sam", "900")]);
    await refresh("", 80);
    await refresh("", 140);
    expect(points("jess")).toBe(100);
    expect(await board()).toEqual({ Jess: 10, Sam: 0 });
    expect([points("jess"), points("sam")]).toEqual([110, 100]);
    expect(db.tables.live_showdown_answers).toMatchObject([{ points_awarded: 10, is_correct: true }, { points_awarded: 0, is_correct: false }]);
  });

  it("is paid when the round came from the schedule's own questions, or by question id", async () => {
    game([answered("jess", "1,450")]);
    const id = "3f0c8a52-5a0e-4a37-9d0c-0c6a3c1b7e11";
    Object.assign(db.tables.trivia_session_questions[0], { occurrence_date: null, question_id: id });
    Object.assign(db.tables.trivia_questions[0], { id, slug: "another-name" });
    await board();
    expect(points("jess")).toBe(110);
  });

  it("a round already settled pays nobody again", async () => {
    game([answered("jess", "1,450"), answered("sam", "900")]);
    await refresh("jess");
    await board();
    await board(1_200);
    expect([points("jess"), points("sam")]).toEqual([110, 100]);
  });

  it("a closer guess saved after somebody was paid isn't paid too", async () => {
    game([answered("sam", "900")]);
    await refresh("");
    db.tables.live_showdown_answers.push(answered("jess", "1,450"));
    expect(await board()).toEqual({ Sam: 10, Jess: 0 });
    expect([points("sam"), points("jess")]).toEqual([110, 100]);
  });

  it("a missed tie pays both, and a tie half paid pays the other", async () => {
    game([answered("jess", "1,450"), answered("andrew", "1,550"), answered("sam", "900")]);
    await board();
    expect([points("jess"), points("andrew"), points("sam")]).toEqual([110, 110, 100]);

    game([answered("jess", "1,450", { points_awarded: 10, is_correct: true }), answered("andrew", "1,550")]);
    await board();
    expect([points("jess"), points("andrew")]).toEqual([100, 110]);
  });

  it("ordinary questions are left alone", async () => {
    game([answered("jess", "1,450"), second("sam", "1999")], ["Paris", "1,500"]);
    await board();
    expect([points("jess"), points("sam")]).toEqual([100, 110]);
  });

  it("two servers refreshing at once pay each question once, and lose none of one player's points", async () => {
    vi.resetModules();
    const other = (await import("@/lib/liveShowdownEngine")).getLiveShowdownState;
    db.everyTable = true;
    for (let seed = 0; seed < 150; seed += 1) {
      game([answered("jess", "1,450"), second("jess", "1,900"), answered("sam", "900"), second("sam", "12")], ["1,500", "2,000"]);
      await together(seed, [() => board(), () => board(BREAK, other), () => board(), () => board(BREAK, other)]);
      expect([seed, points("jess"), points("sam")]).toEqual([seed, 120, 100]);
      expect(await board()).toEqual({ Jess: 20, Sam: 0 });
    }
  });

  it("looks once a round, however many phones refresh", async () => {
    game([answered("jess", "1,450", { points_awarded: 10, is_correct: true }), answered("sam", "900")]);
    await board();
    db.reads = 0;
    await board(1_140);
    const later = db.reads;
    db.reads = 0;
    game(db.tables.live_showdown_answers);
    await Promise.all([board(), board(), board()]);
    expect(db.reads).toBe(3 * later + 1);
  });

  it("looks again when the first look failed, and the break still shows", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    game([answered("jess", "1,450")]);
    let fail = true;
    db.turn = async () => {
      if (fail) {
        fail = false;
        throw new Error("no connection");
      }
    };
    expect(await board()).toEqual({ Jess: 0 });
    expect(log).toHaveBeenCalled();
    log.mockRestore();
    expect(await board(1_131)).toEqual({ Jess: 10 });
    expect(points("jess")).toBe(110);
  });

  it("a payment that failed is tried again by the break's next refresh", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    game([answered("jess", "1,450")]);
    db.fails = failsOnce(isReadingTheTotal);
    expect(await board()).toEqual({ Jess: 0 });
    expect(await board(1_131)).toEqual({ Jess: 10 });
    expect(points("jess")).toBe(110);
    log.mockRestore();
  });
});

type Call = Parameters<NonNullable<typeof db.fails>>[0];
const isReadingTheTotal = ({ table, isWrite, columns }: Call) => table === "users" && !isWrite && columns.includes("points");
const isWritingTheTotal = ({ table, isWrite }: Call) => table === "users" && isWrite;
const failsOnce = (matches: (call: Call) => boolean) => {
  let hasFailed = false;
  return (call: Call) => !hasFailed && matches(call) && (hasFailed = true);
};

describe("points are never lost", () => {
  it("a winner whose total couldn't be read is paid by the next refresh, once (C8)", async () => {
    game([answered("jess", "1,450"), answered("sam", "900")]);
    db.fails = failsOnce(isReadingTheTotal);
    await expect(refresh("sam")).rejects.toThrow("no connection");
    expect(points("jess")).toBe(100);
    expect(db.campaign).not.toHaveBeenCalled();
    expect(await refresh("jess")).toMatchObject({ isCorrect: true, pointsAwarded: 10 });
    await refresh("jess");
    expect(points("jess")).toBe(110);
    expect(db.campaign).toHaveBeenCalledTimes(1);
  });

  it("a payment that may have arrived is never made twice, and says which answer it was for (C8)", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    game([answered("jess", "1,450"), answered("sam", "900")]);
    db.fails = failsOnce(isWritingTheTotal);
    await expect(refresh("sam")).rejects.toThrow("no connection");
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0].join(" ")).toContain("a-jess-1");
    await refresh("jess");
    expect(points("jess")).toBe(100);
    expect(db.campaign).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });

  it("a right answer isn't saved when the total can't be read, so it can be sent again and is paid (C8)", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: at(80) });
    try {
      game([], ["1,500", "Paris"]);
      const send = () => submitLiveShowdownAnswer({ userId: "jess", venueId: "v1", scheduleId: schedule, roundNumber: 1, questionIndex: 2, submittedAnswer: "Paris" });
      db.fails = failsOnce(isReadingTheTotal);
      await expect(send()).rejects.toThrow("no connection");
      expect(db.tables.live_showdown_answers).toEqual([]);
      expect(await send()).toMatchObject({ isCorrect: true, pointsAwarded: 10, alreadySubmitted: false });
      expect(points("jess")).toBe(110);
    } finally {
      vi.useRealTimers();
    }
  });

  it("a right answer and a closest guess paid at the same moment both count (C7)", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: at(80) });
    try {
      db.everyTable = true;
      for (let seed = 0; seed < 150; seed += 1) {
        game([answered("jess", "1,450")], ["1,500", "Paris"]);
        const send = () => submitLiveShowdownAnswer({ userId: "jess", venueId: "v1", scheduleId: schedule, roundNumber: 1, questionIndex: 2, submittedAnswer: "Paris" });
        // The refresh was asked for while question 1's answer was up.
        await together<unknown>(seed, [() => refresh("jess", 74), send]);
        expect([seed, points("jess")]).toEqual([seed, 120]);
        expect(db.tables.live_showdown_answers.map((row) => row.points_awarded)).toEqual([10, 10]);
      }
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("a big game", () => {
  it("the board counts every answer, past the 1,000 the database sends at once (C9)", async () => {
    const players = Array.from({ length: 70 }, (_, index) => `p${String(index).padStart(2, "0")}`);
    // 1,050 answers. The last player has all 15 right and everybody else has one.
    game(players.flatMap((user) => Array.from({ length: 15 }, (_, index) => {
      const isRight = user === "p69" || index === 0;
      return answered(user, "Paris", { id: `${user}-${String(index).padStart(2, "0")}`, question_index: index + 1, is_correct: isRight, points_awarded: isRight ? 10 : 0 });
    })), "Paris");
    db.tables.users.push(...players.map((id) => ({ id, username: id, points: 100, venue_id: "v1" })));

    const state = await getLiveShowdownState(at(BREAK), "v1", "p69");
    if (!state.isGameActive) throw new Error("no game");
    expect(state.leaderboard?.[0]).toMatchObject({ rank: 1, username: "p69", totalPoints: 150 });
    expect(state.leaderboard).toHaveLength(10);
    expect(state.viewerRank).toBe(1);
  });
});

// docs/tv-live-game-polish-plan.md Phase 4: the TV asks for the next screen when this runs out, so it can't be rounded up.
describe("the time left", () => {
  it("is exact for the TV, and in whole seconds for the phones", async () => {
    game([]);
    const left = async (seconds: number) => {
      const state = await getLiveShowdownState(at(seconds), "v1");
      if (!state.isGameActive) throw new Error("no game");
      return [state.phaseEndsInMs, state.secondsRemaining];
    };
    expect(await left(0)).toEqual([60_000, 60]);
    expect(await left(30.6)).toEqual([29_400, 30]);
    expect(await left(59.95)).toEqual([50, 1]);
    expect(await left(64.25)).toEqual([10_750, 11]);
  });
});
