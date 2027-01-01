import { beforeEach, describe, expect, it, vi } from "vitest";

// What GET /api/trivia/live/state hands a phone for the question in play: only what its screen uses.

type Row = Record<string, unknown>;

const db = vi.hoisted(() => ({ tables: {} as Record<string, Row[]> }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/challengeCampaigns", () => ({ applyChallengeCampaignPoints: vi.fn() }));
vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      const tests: Array<(row: Row) => boolean> = [];
      let single = false;
      const run = async () => {
        const hits = (db.tables[table] ?? []).filter((row) => tests.every((test) => test(row)));
        return { data: single ? hits[0] ?? null : hits, error: null, count: hits.length };
      };
      const query: Record<string, unknown> = {
        eq: (key: string, value: unknown) => (tests.push((row) => row[key] === value), query),
        is: (key: string, value: unknown) => (tests.push((row) => (row[key] ?? null) === value), query),
        in: (key: string, values: unknown[]) => (tests.push((row) => values.includes(row[key])), query),
        maybeSingle: () => ((single = true), query),
        update: () => query, select: () => query, order: () => query, limit: () => query, range: () => query,
        then: (done: (value: unknown) => unknown, fail: (reason: unknown) => unknown) => run().then(done, fail),
      };
      return query;
    },
  },
}));

import { GET } from "@/app/api/trivia/live/state/route";
import manifest from "@/data/live-trivia/question-media.json";

const START = Date.parse("2027-01-12T23:00:00Z");
const SLUG = "quote-oscar-wilde-themselves";
const ACCEPTED = ["Oscar Wilde", "O. Wilde"];

/** The whole response, as the phone receives it, `seconds` into question 1 (answers close at 60). */
const responseAt = async (seconds: number): Promise<{ text: string; question: Row }> => {
  vi.setSystemTime(START + seconds * 1000);
  const text = await (await GET(new Request("http://localhost/api/trivia/live/state?venueId=v1"))).text();
  const { state } = JSON.parse(text) as { state: { activeQuestion: Row } };
  return { text, question: state.activeQuestion };
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  db.tables = {
    trivia_schedules: [{ id: "s1", title: "Tuesday", start_time: new Date(START).toISOString(), timezone: "America/New_York", recurring_type: "none", recurring_days: null, num_rounds: 1, venue_id: "v1", intermission_ad_delay_seconds: 10, lobby_ad_enabled: true }],
    trivia_session_questions: [{ id: "sq1", schedule_id: "s1", occurrence_date: "2027-01-12", question_id: SLUG, round_number: 1, question_index: 1 }],
    trivia_questions: [{ id: "id1", slug: SLUG, question: "Who said it?", options: ACCEPTED, correct_answer: 0, category: "Quotes", difficulty: null, question_pool: "live_showdown", image_url: null }],
    live_showdown_answers: [],
    users: [],
    venues: [{ id: "v1", name: "The Tap Room" }],
  };
  return () => vi.useRealTimers();
});

describe("the question a phone receives", () => {
  it("while answers are open: the question, and nothing else about it", async () => {
    for (const seconds of [0, 30, 59]) {
      const { text, question } = await responseAt(seconds);
      expect(question).toEqual({
        id: "id1", question: "Who said it?", category: "Quotes", difficulty: null,
        roundNumber: 1, questionIndex: 1, isClosestGuess: false, imageUrl: null,
      });
      for (const word of [...ACCEPTED, SLUG]) expect(text).not.toContain(word);
    }
  });

  it("once the answer is on screen: the answer, and the slug Report needs", async () => {
    const { text, question } = await responseAt(65);
    expect(question.questionId).toBe(SLUG);
    expect(JSON.parse(text).state.revealedAnswer).toBe("Oscar Wilde");
    expect(question).not.toHaveProperty("options");
    expect(text).not.toContain("O. Wilde");
  });

  it("a picture: the small copy, under a name that doesn't give the answer away, with its credit and fit", async () => {
    const link = "/maps/geography-map-texas.png";
    Object.assign(db.tables.trivia_questions[0], { image_url: link });
    for (const seconds of [30, 65]) {
      const { text, question } = await responseAt(seconds);
      expect(question).toMatchObject({
        imageUrl: `/question-media/${manifest[link].file}`,
        imageCredit: "Map: Natural Earth / U.S. Census",
        imageFit: "contain",
      });
      expect(text).not.toMatch(/\/maps\/|texas/i);
    }
  });

  it("a picture added since the last conversion still shows, from its own link", async () => {
    const link = "https://images.unsplash.com/photo-not-converted-yet?w=800&fit=crop";
    Object.assign(db.tables.trivia_questions[0], { image_url: link });
    const { question } = await responseAt(30);
    expect(question.imageUrl).toBe(link);
    expect(question).not.toHaveProperty("imageFit");
  });
});
