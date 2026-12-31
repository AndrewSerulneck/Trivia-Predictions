import { beforeEach, describe, expect, it, vi } from "vitest";

// ── Fake Supabase query builder ──────────────────────────────────────────────
// A minimal in-memory stand-in for supabase-js's chainable, thenable query
// builder — just enough of the surface scoreRound/buildResults/
// awardCategoryBlitzPoints/mergeCumulativeSessionTotals actually use
// (select/eq/in/update + count:exact,head:true + maybeSingle), with real
// mutation semantics so assertions can read back DB state after scoreRound
// runs. No upsert support — nothing on this call path uses it (submissions/
// participants are seeded as fixtures). `upsert` is the one submitAnswer
// uses: insert-or-replace on round_id + user_id + category_index.
type Row = Record<string, unknown>;
type FakeState = Record<string, Row[]>;

function matchRow(row: Row, filters: [string, string, unknown][]): boolean {
  return filters.every(([type, col, val]) => {
    if (type === "eq") return row[col] === val;
    if (type === "in") return Array.isArray(val) && val.includes(row[col]);
    return true;
  });
}

function makeBuilder(state: FakeState, table: string) {
  const filters: [string, string, unknown][] = [];
  let countMode: { count?: string; head?: boolean } | null = null;
  let pendingUpdate: Row | null = null;
  let upserted: Row | null = null;

  function currentRows(): Row[] {
    return (state[table] ?? []).filter((r) => matchRow(r, filters));
  }

  async function exec(): Promise<{ rows: Row[]; count: number | null }> {
    if (upserted) return { rows: [upserted], count: null };
    if (countMode) {
      return { rows: [], count: currentRows().length };
    }
    if (pendingUpdate) {
      const rows = currentRows();
      for (const r of rows) Object.assign(r, pendingUpdate);
      return { rows, count: null };
    }
    return { rows: currentRows(), count: null };
  }

  const builder = {
    select(_cols: string, opts?: { count?: string; head?: boolean }) {
      if (opts?.count) countMode = opts;
      return builder;
    },
    eq(col: string, val: unknown) {
      filters.push(["eq", col, val]);
      return builder;
    },
    in(col: string, vals: unknown[]) {
      filters.push(["in", col, vals]);
      return builder;
    },
    update(patch: Row) {
      pendingUpdate = patch;
      return builder;
    },
    upsert(row: Row) {
      const rows = (state[table] ??= []);
      const existing = rows.find(
        (r) => r.round_id === row.round_id && r.user_id === row.user_id && r.category_index === row.category_index
      );
      if (existing) {
        Object.assign(existing, row);
        upserted = existing;
      } else {
        upserted = {
          id: `sub-${rows.length + 1}`,
          is_unique: null,
          is_valid: null,
          invalid_reason: null,
          points_awarded: 0,
          submitted_at: new Date().toISOString(),
          ...row,
        };
        rows.push(upserted);
      }
      return builder;
    },
    async maybeSingle() {
      const { rows } = await exec();
      return { data: rows[0] ?? null, error: null };
    },
    async single() {
      const { rows } = await exec();
      return rows[0] ? { data: rows[0], error: null } : { data: null, error: { message: "no rows" } };
    },
    then(resolve: (v: unknown) => void, reject: (e: unknown) => void) {
      exec()
        .then(({ rows, count }) => (countMode ? { data: null, error: null, count } : { data: rows, error: null }))
        .then(resolve, reject);
    },
  };

  return builder;
}

function makeFakeDb(state: FakeState) {
  return (table: string) => makeBuilder(state, table);
}

// ── Mocks ─────────────────────────────────────────────────────────────────────
const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  anthropicCreate: vi.fn(),
  broadcastCategoryBlitz: vi.fn(),
  applyChallengeCampaignPoints: vi.fn(),
  trackAnthropicUsage: vi.fn(async () => undefined),
}));

vi.mock("server-only", () => ({}));
vi.mock("@anthropic-ai/sdk", () => ({
  default: class AnthropicMock {
    messages = { create: mocks.anthropicCreate };
  },
}));
vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: { from: mocks.from },
}));
vi.mock("@/lib/categoryBlitzBroadcast", () => ({
  broadcastCategoryBlitz: mocks.broadcastCategoryBlitz,
}));
vi.mock("@/lib/challengeCampaigns", () => ({
  applyChallengeCampaignPoints: mocks.applyChallengeCampaignPoints,
}));
vi.mock("@/lib/llmCostTracker", () => ({
  trackAnthropicUsage: mocks.trackAnthropicUsage,
}));

import { getRoundResults, scoreRound, submitAnswer } from "@/lib/categoryBlitz";

// Answers every validate/moderate LLM call with all-clear (valid=true /
// safe=true) by index, regardless of which prompt fired — this harness pins
// scoring/attribution logic, not judge/moderator content decisions.
function installAnthropicMock() {
  mocks.anthropicCreate.mockImplementation(async (params: { messages: { content: string }[] }) => {
    const prompt = params.messages[0]?.content ?? "";
    const itemLines = prompt.match(/^\d+\.\s/gm) ?? [];
    const isModeration = prompt.includes("content-safety moderator");
    const arr = itemLines.map((_: string, i: number) =>
      isModeration ? { index: i + 1, safe: true, reason: null } : { index: i + 1, valid: true, reason: null }
    );
    return {
      content: [{ type: "text", text: JSON.stringify(arr) }],
      usage: { input_tokens: 10, output_tokens: 10 },
    };
  });
}

const ROOM_VENUE_ID = "hc-cbz-live"; // the pooled room — deliberately never a real venue in these fixtures
const CATEGORIES = Array.from({ length: 12 }, (_, i) => (i === 0 ? "Animals" : `Category ${i}`));

function makeRound(overrides: Partial<Row> = {}): Row {
  return {
    id: "round-1",
    session_id: "sess-1",
    venue_id: ROOM_VENUE_ID,
    letter: "T",
    category_set_index: 0,
    categories: CATEGORIES,
    started_at: "2026-07-01T00:00:00.000Z",
    ends_at: "2026-07-01T00:03:00.000Z", // well in the past relative to any test run
    status: "active",
    created_at: "2026-07-01T00:00:00.000Z",
    scored_at: null,
    mode: "standard",
    ...overrides,
  };
}

function makeSubmission(overrides: Partial<Row>): Row {
  return {
    id: `sub-${Math.random().toString(36).slice(2)}`,
    round_id: "round-1",
    category_index: 0,
    auth_id: null,
    is_unique: null,
    is_valid: null,
    invalid_reason: null,
    points_awarded: 0,
    submitted_at: "2026-07-01T00:01:00.000Z",
    ...overrides,
  };
}

beforeEach(() => {
  mocks.from.mockReset();
  mocks.anthropicCreate.mockReset();
  mocks.broadcastCategoryBlitz.mockReset();
  mocks.applyChallengeCampaignPoints.mockReset();
  mocks.applyChallengeCampaignPoints.mockResolvedValue(null);
  installAnthropicMock();
});

describe("scoreRound — Category Blitz global-room venue attribution (Phase 3 regression)", () => {
  it("standard mode, 3 pooled players from 2 different venues: each player's challenge-campaign points attribute to THEIR OWN real venue, not the pooled room", async () => {
    // Pooling scenario: round.venue_id is the shared hidden room (ROOM_VENUE_ID),
    // but the 3 players are physically at two different real venues. Before the
    // Phase 3 fix, awardCategoryBlitzPoints was called with round.venue_id for
    // every player — under pooling that would attribute every player's
    // challenge-campaign progress to the hidden room instead of their own venue.
    const state: FakeState = {
      category_blitz_rounds: [makeRound()],
      category_blitz_sessions: [{ id: "sess-1", cumulative_totals: {} }],
      category_blitz_session_participants: [
        { session_id: "sess-1", user_id: "u1", venue_id: ROOM_VENUE_ID },
        { session_id: "sess-1", user_id: "u2", venue_id: ROOM_VENUE_ID },
        { session_id: "sess-1", user_id: "u3", venue_id: ROOM_VENUE_ID },
      ],
      category_blitz_submissions: [
        makeSubmission({ id: "sub-1", user_id: "u1", venue_id: "venue-alpha", answer: "Tiger", normalized_answer: "tiger" }),
        makeSubmission({ id: "sub-2", user_id: "u2", venue_id: "venue-alpha", answer: "Turtle", normalized_answer: "turtle" }),
        makeSubmission({ id: "sub-3", user_id: "u3", venue_id: "venue-beta", answer: "Toad", normalized_answer: "toad" }),
      ],
      users: [
        { id: "u1", points: 0 },
        { id: "u2", points: 0 },
        { id: "u3", points: 0 },
      ],
    };
    mocks.from.mockImplementation(makeFakeDb(state));

    const results = await scoreRound("round-1");

    // Scoring itself: all 3 answers are unique, letter-correct, LLM-valid.
    const subs = state.category_blitz_submissions;
    expect(subs.find((s) => s.id === "sub-1")?.points_awarded).toBe(2);
    expect(subs.find((s) => s.id === "sub-2")?.points_awarded).toBe(2);
    expect(subs.find((s) => s.id === "sub-3")?.points_awarded).toBe(2);
    expect(results.playerCount).toBe(3);

    // The regression pin: attribution by the SUBMITTER'S OWN venue.
    const callsByUser = new Map(
      mocks.applyChallengeCampaignPoints.mock.calls.map((args: unknown[]) => {
        const call = args[0] as Row;
        return [call.userId, call.venueId];
      })
    );
    expect(callsByUser.get("u1")).toBe("venue-alpha");
    expect(callsByUser.get("u2")).toBe("venue-alpha");
    expect(callsByUser.get("u3")).toBe("venue-beta");
    // Never the pooled room — this is exactly what Phase 3 fixed.
    for (const [, venueId] of callsByUser) {
      expect(venueId).not.toBe(ROOM_VENUE_ID);
    }
    expect(mocks.applyChallengeCampaignPoints).toHaveBeenCalledTimes(3);

    // users.points reflects the awarded points (campaign mock returns null,
    // so finalPoints falls back to the raw awarded points).
    expect(state.users.find((u) => u.id === "u1")?.points).toBe(2);
    expect(state.users.find((u) => u.id === "u2")?.points).toBe(2);
    expect(state.users.find((u) => u.id === "u3")?.points).toBe(2);
  });

  it("reverse mode, 2 pooled players from 2 different venues matching on the same answer: attribution still uses each player's own venue", async () => {
    const state: FakeState = {
      category_blitz_rounds: [makeRound({ id: "round-2", session_id: "sess-2", mode: "reverse" })],
      category_blitz_sessions: [{ id: "sess-2", cumulative_totals: {} }],
      category_blitz_session_participants: [
        { session_id: "sess-2", user_id: "u4", venue_id: ROOM_VENUE_ID },
        { session_id: "sess-2", user_id: "u5", venue_id: ROOM_VENUE_ID },
      ],
      category_blitz_submissions: [
        makeSubmission({ id: "sub-4", round_id: "round-2", user_id: "u4", venue_id: "venue-alpha", answer: "Toad", normalized_answer: "toad" }),
        makeSubmission({ id: "sub-5", round_id: "round-2", user_id: "u5", venue_id: "venue-beta", answer: "Toad", normalized_answer: "toad" }),
      ],
      users: [
        { id: "u4", points: 0 },
        { id: "u5", points: 0 },
      ],
    };
    mocks.from.mockImplementation(makeFakeDb(state));

    await scoreRound("round-2");

    // Both matched the crowd (2 players, same answer) → reverseRoundPoints(2) = 2 each.
    const subs = state.category_blitz_submissions;
    expect(subs.find((s) => s.id === "sub-4")?.points_awarded).toBe(2);
    expect(subs.find((s) => s.id === "sub-5")?.points_awarded).toBe(2);

    const callsByUser = new Map(
      mocks.applyChallengeCampaignPoints.mock.calls.map((args: unknown[]) => {
        const call = args[0] as Row;
        return [call.userId, call.venueId];
      })
    );
    expect(callsByUser.get("u4")).toBe("venue-alpha");
    expect(callsByUser.get("u5")).toBe("venue-beta");
    for (const [, venueId] of callsByUser) {
      expect(venueId).not.toBe(ROOM_VENUE_ID);
    }
  });

  it("standard mode, below the 3-player minimum (2 pooled participants): everyone scores 0 and challenge points are never awarded to anyone", async () => {
    const state: FakeState = {
      category_blitz_rounds: [makeRound({ id: "round-3", session_id: "sess-3" })],
      category_blitz_sessions: [{ id: "sess-3", cumulative_totals: {} }],
      category_blitz_session_participants: [
        { session_id: "sess-3", user_id: "u6", venue_id: ROOM_VENUE_ID },
        { session_id: "sess-3", user_id: "u7", venue_id: ROOM_VENUE_ID },
      ],
      category_blitz_submissions: [
        makeSubmission({ id: "sub-6", round_id: "round-3", user_id: "u6", venue_id: "venue-alpha", answer: "Tiger", normalized_answer: "tiger" }),
        makeSubmission({ id: "sub-7", round_id: "round-3", user_id: "u7", venue_id: "venue-beta", answer: "Turtle", normalized_answer: "turtle" }),
      ],
      users: [
        { id: "u6", points: 0 },
        { id: "u7", points: 0 },
      ],
    };
    mocks.from.mockImplementation(makeFakeDb(state));

    const results = await scoreRound("round-3");

    const subs = state.category_blitz_submissions;
    expect(subs.find((s) => s.id === "sub-6")?.points_awarded).toBe(0);
    expect(subs.find((s) => s.id === "sub-7")?.points_awarded).toBe(0);
    expect(results.playerCount).toBe(2);

    // pts > 0 gates the award call entirely — below the minimum, no one's
    // challenge-campaign progress (real venue or otherwise) is touched.
    expect(mocks.applyChallengeCampaignPoints).not.toHaveBeenCalled();
    expect(state.users.find((u) => u.id === "u6")?.points).toBe(0);
    expect(state.users.find((u) => u.id === "u7")?.points).toBe(0);
  });
});

describe("scoreRound — alliteration bonus (+1, both modes)", () => {
  function participants(sessionId: string, userIds: string[]): Row[] {
    return userIds.map((user_id) => ({ session_id: sessionId, user_id, venue_id: ROOM_VENUE_ID }));
  }

  it("standard mode: a unique, valid, alliterative answer scores 2 + 1; a plain one scores 2; a duplicate alliterative one scores 0", async () => {
    const state: FakeState = {
      category_blitz_rounds: [makeRound({ id: "round-a1", session_id: "sess-a1" })],
      category_blitz_sessions: [{ id: "sess-a1", cumulative_totals: {} }],
      category_blitz_session_participants: participants("sess-a1", ["u1", "u2", "u3"]),
      category_blitz_submissions: [
        makeSubmission({ id: "sub-allit", round_id: "round-a1", user_id: "u1", venue_id: "venue-alpha", answer: "Tasmanian Tiger", normalized_answer: "tasmanian tiger" }),
        makeSubmission({ id: "sub-plain", round_id: "round-a1", user_id: "u2", venue_id: "venue-alpha", answer: "Turtle", normalized_answer: "turtle" }),
        makeSubmission({ id: "sub-dup-1", round_id: "round-a1", user_id: "u2", venue_id: "venue-alpha", category_index: 1, answer: "Tiny Toad", normalized_answer: "tiny toad" }),
        makeSubmission({ id: "sub-dup-2", round_id: "round-a1", user_id: "u3", venue_id: "venue-alpha", category_index: 1, answer: "Tiny Toad", normalized_answer: "tiny toad" }),
      ],
      users: [
        { id: "u1", points: 0 },
        { id: "u2", points: 0 },
        { id: "u3", points: 0 },
      ],
    };
    mocks.from.mockImplementation(makeFakeDb(state));

    const results = await scoreRound("round-a1");

    const subs = state.category_blitz_submissions;
    expect(subs.find((s) => s.id === "sub-allit")?.points_awarded).toBe(3);
    expect(subs.find((s) => s.id === "sub-plain")?.points_awarded).toBe(2);
    expect(subs.find((s) => s.id === "sub-dup-1")?.points_awarded).toBe(0);
    expect(subs.find((s) => s.id === "sub-dup-2")?.points_awarded).toBe(0);

    // The bonus flows through points_awarded into users.points and the session totals.
    expect(state.users.find((u) => u.id === "u1")?.points).toBe(3);
    expect(results.totals.find((t) => t.userId === "u1")?.points).toBe(3);
    const answer = results.results[0].answers.find((a) => a.userId === "u1");
    expect(answer?.reason).toBe("correct");
    expect(answer?.pointsAwarded).toBe(3);
  });

  it("standard mode, below the 3-player minimum: an alliterative answer still scores 0", async () => {
    const state: FakeState = {
      category_blitz_rounds: [makeRound({ id: "round-a2", session_id: "sess-a2" })],
      category_blitz_sessions: [{ id: "sess-a2", cumulative_totals: {} }],
      category_blitz_session_participants: participants("sess-a2", ["u1", "u2"]),
      category_blitz_submissions: [
        makeSubmission({ id: "sub-a2", round_id: "round-a2", user_id: "u1", venue_id: "venue-alpha", answer: "Tasmanian Tiger", normalized_answer: "tasmanian tiger" }),
      ],
      users: [{ id: "u1", points: 0 }, { id: "u2", points: 0 }],
    };
    mocks.from.mockImplementation(makeFakeDb(state));

    await scoreRound("round-a2");

    expect(state.category_blitz_submissions[0].points_awarded).toBe(0);
    expect(mocks.applyChallengeCampaignPoints).not.toHaveBeenCalled();
  });

  it("standard mode: an LLM-invalid alliterative answer scores 0 (no bonus on a 0-point answer)", async () => {
    mocks.anthropicCreate.mockImplementation(async (params: { messages: { content: string }[] }) => {
      const prompt = params.messages[0]?.content ?? "";
      const itemLines = prompt.match(/^\d+\.\s/gm) ?? [];
      const arr = itemLines.map((_: string, i: number) => ({ index: i + 1, valid: false, reason: "not an animal" }));
      return { content: [{ type: "text", text: JSON.stringify(arr) }], usage: { input_tokens: 10, output_tokens: 10 } };
    });
    const state: FakeState = {
      category_blitz_rounds: [makeRound({ id: "round-a3", session_id: "sess-a3" })],
      category_blitz_sessions: [{ id: "sess-a3", cumulative_totals: {} }],
      category_blitz_session_participants: participants("sess-a3", ["u1", "u2", "u3"]),
      category_blitz_submissions: [
        makeSubmission({ id: "sub-a3", round_id: "round-a3", user_id: "u1", venue_id: "venue-alpha", answer: "Table Top", normalized_answer: "table top" }),
      ],
      users: [{ id: "u1", points: 0 }, { id: "u2", points: 0 }, { id: "u3", points: 0 }],
    };
    mocks.from.mockImplementation(makeFakeDb(state));

    await scoreRound("round-a3");

    expect(state.category_blitz_submissions[0].points_awarded).toBe(0);
  });

  it("Majority Rules: matched alliterative answers score crowd points + 1, a solo alliterative answer 1 + 1, a wrong-letter one 0", async () => {
    const state: FakeState = {
      category_blitz_rounds: [makeRound({ id: "round-a4", session_id: "sess-a4", mode: "reverse" })],
      category_blitz_sessions: [{ id: "sess-a4", cumulative_totals: {} }],
      category_blitz_session_participants: participants("sess-a4", ["u1", "u2", "u3"]),
      category_blitz_submissions: [
        makeSubmission({ id: "sub-m1", round_id: "round-a4", user_id: "u1", venue_id: "venue-alpha", answer: "Tiny Toad", normalized_answer: "tiny toad" }),
        makeSubmission({ id: "sub-m2", round_id: "round-a4", user_id: "u2", venue_id: "venue-alpha", answer: "Tiny Toad", normalized_answer: "tiny toad" }),
        makeSubmission({ id: "sub-solo", round_id: "round-a4", user_id: "u3", venue_id: "venue-alpha", category_index: 1, answer: "Tall Tree", normalized_answer: "tall tree" }),
        makeSubmission({ id: "sub-plain", round_id: "round-a4", user_id: "u1", venue_id: "venue-alpha", category_index: 2, answer: "Tiger", normalized_answer: "tiger" }),
        makeSubmission({ id: "sub-wrong", round_id: "round-a4", user_id: "u2", venue_id: "venue-alpha", category_index: 3, answer: "Big Bear", normalized_answer: "big bear" }),
      ],
      users: [{ id: "u1", points: 0 }, { id: "u2", points: 0 }, { id: "u3", points: 0 }],
    };
    mocks.from.mockImplementation(makeFakeDb(state));

    const results = await scoreRound("round-a4");

    const subs = state.category_blitz_submissions;
    expect(subs.find((s) => s.id === "sub-m1")?.points_awarded).toBe(3); // 2 players matched + 1
    expect(subs.find((s) => s.id === "sub-m2")?.points_awarded).toBe(3);
    expect(subs.find((s) => s.id === "sub-solo")?.points_awarded).toBe(2); // solo 1 + 1
    expect(subs.find((s) => s.id === "sub-plain")?.points_awarded).toBe(1); // solo, no bonus
    expect(subs.find((s) => s.id === "sub-wrong")?.points_awarded).toBe(0);

    const solo = results.results[1].answers.find((a) => a.userId === "u3");
    expect(solo?.reason).toBe("too_obscure");
    expect(results.totals.find((t) => t.userId === "u1")?.points).toBe(4);
  });
});

// docs/category-blitz-six-categories-tv-plan.md Phase 1: rounds now draw 6
// categories in 60 s, but a round started before that deploy (12 categories,
// 180 s — makeRound's defaults) must still score every category it has.
describe("scoreRound — a 12-category round from before the 6-category deploy", () => {
  it("scores an answer in its 12th category and returns all 12 categories", async () => {
    const state: FakeState = {
      category_blitz_rounds: [makeRound({ id: "round-old", session_id: "sess-old" })],
      category_blitz_sessions: [{ id: "sess-old", cumulative_totals: {} }],
      category_blitz_session_participants: [
        { session_id: "sess-old", user_id: "u1", venue_id: ROOM_VENUE_ID },
        { session_id: "sess-old", user_id: "u2", venue_id: ROOM_VENUE_ID },
        { session_id: "sess-old", user_id: "u3", venue_id: ROOM_VENUE_ID },
      ],
      category_blitz_submissions: [
        makeSubmission({ id: "old-1", round_id: "round-old", user_id: "u1", venue_id: "venue-alpha", category_index: 11, answer: "Tiger", normalized_answer: "tiger" }),
        makeSubmission({ id: "old-2", round_id: "round-old", user_id: "u2", venue_id: "venue-alpha", category_index: 11, answer: "Turtle", normalized_answer: "turtle" }),
        makeSubmission({ id: "old-3", round_id: "round-old", user_id: "u3", venue_id: "venue-alpha", category_index: 0, answer: "Toad", normalized_answer: "toad" }),
      ],
      users: [
        { id: "u1", points: 0 },
        { id: "u2", points: 0 },
        { id: "u3", points: 0 },
      ],
    };
    mocks.from.mockImplementation(makeFakeDb(state));

    const results = await scoreRound("round-old");

    expect(results.results).toHaveLength(12);
    expect(state.category_blitz_submissions.find((s) => s.id === "old-1")?.points_awarded).toBe(2);
    expect(state.category_blitz_submissions.find((s) => s.id === "old-2")?.points_awarded).toBe(2);
    expect(results.results[11].answers.map((a) => a.userId).sort()).toEqual(["u1", "u2"]);
  });
});

// docs/category-blitz-six-categories-tv-plan.md CR1.1 (F1): a round's board is
// its own `categories`. An answer for an index past the board (a crafted
// request: the app only shows the board) is rejected on submit and, if one is
// already stored, scores nothing.
describe("Category Blitz — answers only for categories on the board (CR1.1)", () => {
  const SIX = ["Animals", "Food", "Cities", "Sports", "Brands", "Movies"];
  const players = (sessionId: string): Row[] =>
    ["u1", "u2", "u3"].map((user_id) => ({ session_id: sessionId, user_id, venue_id: ROOM_VENUE_ID }));

  it("reverse round, 6 categories: an answer at index 8 scores 0 and adds nothing to the totals; index 2 scores as usual", async () => {
    const state: FakeState = {
      category_blitz_rounds: [makeRound({ id: "round-r6", session_id: "sess-r6", mode: "reverse", categories: SIX })],
      category_blitz_sessions: [{ id: "sess-r6", cumulative_totals: {} }],
      category_blitz_session_participants: players("sess-r6"),
      category_blitz_submissions: [
        makeSubmission({ id: "on-1", round_id: "round-r6", user_id: "u1", venue_id: "venue-alpha", category_index: 2, answer: "Toronto", normalized_answer: "toronto" }),
        makeSubmission({ id: "on-2", round_id: "round-r6", user_id: "u2", venue_id: "venue-alpha", category_index: 2, answer: "Toronto", normalized_answer: "toronto" }),
        makeSubmission({ id: "off-1", round_id: "round-r6", user_id: "u1", venue_id: "venue-alpha", category_index: 8, answer: "Tapir", normalized_answer: "tapir" }),
        makeSubmission({ id: "off-2", round_id: "round-r6", user_id: "u2", venue_id: "venue-alpha", category_index: 8, answer: "Tapir", normalized_answer: "tapir" }),
        makeSubmission({ id: "off-3", round_id: "round-r6", user_id: "u3", venue_id: "venue-alpha", category_index: 8, answer: "Tapir", normalized_answer: "tapir" }),
      ],
      users: [{ id: "u1", points: 0 }, { id: "u2", points: 0 }, { id: "u3", points: 0 }],
    };
    mocks.from.mockImplementation(makeFakeDb(state));

    const results = await scoreRound("round-r6");

    const subs = state.category_blitz_submissions;
    expect(subs.find((s) => s.id === "on-1")?.points_awarded).toBe(2);
    expect(subs.find((s) => s.id === "on-2")?.points_awarded).toBe(2);
    for (const id of ["off-1", "off-2", "off-3"]) {
      const row = subs.find((s) => s.id === id);
      expect(row?.points_awarded).toBe(0);
      expect(row?.is_valid).toBe(false);
      expect(row?.invalid_reason).toBe("not_on_board");
    }
    // Totals hold only the on-board points; u3 (off-board only) earned nothing.
    expect(state.users.find((u) => u.id === "u1")?.points).toBe(2);
    expect(state.users.find((u) => u.id === "u3")?.points).toBe(0);
    const totals = state.category_blitz_sessions[0].cumulative_totals as Record<string, number>;
    expect(totals.u1).toBe(2);
    expect(totals.u3 ?? 0).toBe(0);
    expect(results.results).toHaveLength(6);
    // The off-board answer is never sent to the moderator.
    const prompts = mocks.anthropicCreate.mock.calls.map((args: unknown[]) => JSON.stringify(args[0]));
    expect(prompts.some((p: string) => p.includes("Tapir"))).toBe(false);
  });

  it("standard round, 6 categories: an answer at index 8 scores 0 and is not sent to the judge", async () => {
    const state: FakeState = {
      category_blitz_rounds: [makeRound({ id: "round-s6", session_id: "sess-s6", categories: SIX })],
      category_blitz_sessions: [{ id: "sess-s6", cumulative_totals: {} }],
      category_blitz_session_participants: players("sess-s6"),
      category_blitz_submissions: [
        makeSubmission({ id: "on-s", round_id: "round-s6", user_id: "u1", venue_id: "venue-alpha", category_index: 2, answer: "Toronto", normalized_answer: "toronto" }),
        makeSubmission({ id: "off-s", round_id: "round-s6", user_id: "u2", venue_id: "venue-alpha", category_index: 8, answer: "Tapir", normalized_answer: "tapir" }),
      ],
      users: [{ id: "u1", points: 0 }, { id: "u2", points: 0 }, { id: "u3", points: 0 }],
    };
    mocks.from.mockImplementation(makeFakeDb(state));

    await scoreRound("round-s6");

    const subs = state.category_blitz_submissions;
    expect(subs.find((s) => s.id === "on-s")?.points_awarded).toBe(2);
    const off = subs.find((s) => s.id === "off-s");
    expect(off?.points_awarded).toBe(0);
    expect(off?.is_valid).toBe(false);
    expect(off?.invalid_reason).toBe("not_on_board");
    expect(state.users.find((u) => u.id === "u2")?.points).toBe(0);
    const prompts = mocks.anthropicCreate.mock.calls.map((args: unknown[]) => JSON.stringify(args[0]));
    expect(prompts.some((p: string) => p.includes("Tapir"))).toBe(false);
  });

  const activeRound = (categories: string[]): Row =>
    makeRound({
      id: "round-live",
      categories,
      ends_at: new Date(Date.now() + 30_000).toISOString(),
    });

  it("submitAnswer rejects index 6 in a 6-category round", async () => {
    const state: FakeState = { category_blitz_rounds: [activeRound(SIX)], category_blitz_submissions: [] };
    mocks.from.mockImplementation(makeFakeDb(state));

    await expect(
      submitAnswer({ roundId: "round-live", userId: "u1", venueId: "venue-alpha", categoryIndex: 6, answer: "Tapir" })
    ).rejects.toThrow("This category isn't on the board.");
    expect(state.category_blitz_submissions).toHaveLength(0);
  });

  it("submitAnswer accepts index 5 in a 6-category round and index 11 in a 12-category round started before the deploy", async () => {
    const state: FakeState = { category_blitz_rounds: [activeRound(SIX)], category_blitz_submissions: [] };
    mocks.from.mockImplementation(makeFakeDb(state));
    const six = await submitAnswer({ roundId: "round-live", userId: "u1", venueId: "venue-alpha", categoryIndex: 5, answer: "Titanic" });
    expect(six.categoryIndex).toBe(5);

    const oldState: FakeState = { category_blitz_rounds: [activeRound(CATEGORIES)], category_blitz_submissions: [] };
    mocks.from.mockImplementation(makeFakeDb(oldState));
    const twelve = await submitAnswer({ roundId: "round-live", userId: "u1", venueId: "venue-alpha", categoryIndex: 11, answer: "Tiger" });
    expect(twelve.categoryIndex).toBe(11);
    expect(oldState.category_blitz_submissions).toHaveLength(1);
  });
});

describe("getRoundResults", () => {
  const seed = (status: string): void => {
    mocks.from.mockImplementation(
      makeFakeDb({
        category_blitz_rounds: [makeRound({ status })],
        category_blitz_sessions: [{ id: "sess-1", cumulative_totals: { u1: 7 } }],
        category_blitz_session_participants: ["u1", "u2", "u3"].map((user_id) => ({ session_id: "sess-1", user_id })),
        category_blitz_submissions: [
          makeSubmission({ id: "sub-1", user_id: "u1", answer: "Tiger", normalized_answer: "tiger" }),
          makeSubmission({ id: "sub-2", user_id: "u2", answer: "Toad", normalized_answer: "toad" }),
        ],
        users: [{ id: "u1", username: "Ann" }, { id: "u2", username: "Bo" }],
      }),
    );
  };

  it("while a round is on: the standings, and no answers", async () => {
    seed("active");
    const results = await getRoundResults("round-1");
    expect(results.results).toHaveLength(CATEGORIES.length);
    expect(results.results.flatMap((category) => category.answers)).toEqual([]);
    expect(results.totals).toEqual([{ userId: "u1", username: "Ann", points: 7 }]);
    expect(JSON.stringify(results)).not.toMatch(/tiger|toad/i);
  });

  it.each(["scoring", "complete"])("once it has closed (%s): every answer", async (status) => {
    seed(status);
    const results = await getRoundResults("round-1");
    expect(results.results[0].answers.map((answer) => answer.answer)).toEqual(["Tiger", "Toad"]);
  });
});
