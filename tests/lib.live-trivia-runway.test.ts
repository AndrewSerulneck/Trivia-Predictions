import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: null }));

import { computeLiveTriviaRunway } from "@/lib/liveTriviaRunway";

const NOW = new Date("2026-12-12T00:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString();

const bank = (category: string, count: number, createdDaysAgo: number) =>
  Array.from({ length: count }, (_, i) => ({
    slug: `${category}-${i}`.toLowerCase().replace(/\W+/g, "-"),
    category,
    created_at: daysAgo(createdDaysAgo),
  }));

const seenRows = (venue: string, prefix: string, count: number) =>
  Array.from({ length: count }, (_, i) => ({ venue_id: venue, question_id: `${prefix}-${i}` }));

describe("computeLiveTriviaRunway", () => {
  const questions = [...bank("Science", 100, 200), ...bank("Music", 100, 200), ...bank("Science", 20, 5)].map(
    (q, i) => ({ ...q, slug: `${q.category.toLowerCase()}-${i}` }),
  );
  const science = questions.filter((q) => q.category === "Science");

  it("computes use per month, months left, pace and target", () => {
    const seen = science.slice(0, 90).map((q) => ({ venue_id: "a", question_id: q.slug }));
    const runway = computeLiveTriviaRunway({
      venues: [{ id: "a", name: "A", hidden: false }],
      summary: [{ venue_id: "a", category: "Science", unseen_active: 30 }],
      seen,
      questions,
      resets: [],
      now: NOW,
    });
    const row = runway.venues[0].categories.find((c) => c.category === "Science");
    expect(row).toMatchObject({ left: 30, usePerMonth: 30, monthsLeft: 1 });
    const cat = runway.categories.find((c) => c.category === "Science");
    expect(cat).toMatchObject({ pace: 20, busiestUse: 30, target: 45, behind: true });
    expect(runway.alert).toBe(true);
  });

  it("zero use gives no months-left and no alert", () => {
    const runway = computeLiveTriviaRunway({
      venues: [{ id: "a", name: "A", hidden: false }],
      summary: [],
      seen: [{ venue_id: "a", question_id: "music-100" }],
      questions,
      resets: [],
      now: NOW,
    });
    const science = runway.venues[0].categories.find((c) => c.category === "Science");
    expect(science).toMatchObject({ usePerMonth: 0, monthsLeft: null, left: 120 });
    expect(runway.categories.find((c) => c.category === "Science")?.behind).toBe(false);
  });

  it("leaves out hidden and idle venues", () => {
    const seen = [...seenRows("hidden", "science", 5), ...seenRows("a", "science", 5)];
    const runway = computeLiveTriviaRunway({
      venues: [
        { id: "hidden", name: "H", hidden: true },
        { id: "idle", name: "I", hidden: false },
        { id: "a", name: "A", hidden: false },
      ],
      summary: [],
      seen,
      questions,
      resets: [],
      now: NOW,
    });
    expect(runway.venues.map((v) => v.venueId)).toEqual(["a"]);
  });

  it("a category with 0 left at a venue in use is the shortest runway and alerts", () => {
    const runway = computeLiveTriviaRunway({
      venues: [{ id: "a", name: "A", hidden: false }],
      summary: [{ venue_id: "a", category: "Music", unseen_active: 0 }],
      seen: [{ venue_id: "a", question_id: "music-120" }],
      questions,
      resets: [],
      now: NOW,
    });
    expect(runway.venues[0].categories[0]).toMatchObject({ category: "Music", left: 0, monthsLeft: 0 });
    expect(runway.alert).toBe(true);
  });

  it("counts only repeats from the last 90 days", () => {
    const runway = computeLiveTriviaRunway({
      venues: [{ id: "a", name: "A", hidden: false }],
      summary: [],
      seen: [{ venue_id: "a", question_id: "music-120" }],
      questions,
      resets: [
        { venue_id: "a", category: "Music", freed_within_730d_count: 24, created_at: daysAgo(10) },
        { venue_id: "a", category: "Music", freed_within_730d_count: 24, created_at: daysAgo(200) },
      ],
      now: NOW,
    });
    expect(runway.venues[0].repeats90).toBe(24);
  });

  it("alerts on repeats inside two years from the last 30 days only (Phase 6)", () => {
    const base = {
      venues: [{ id: "a", name: "A", hidden: false }],
      summary: [],
      seen: [{ venue_id: "a", question_id: "music-120" }],
      questions: questions.map((q) => ({ ...q, created_at: daysAgo(5) })),
      now: NOW,
    };
    const old = computeLiveTriviaRunway({
      ...base,
      resets: [{ venue_id: "a", category: "Music", freed_within_730d_count: 5, created_at: daysAgo(45) }],
    });
    expect(old.venues[0].repeats90).toBe(5);
    expect(old.alert).toBe(false);
    const recent = computeLiveTriviaRunway({
      ...base,
      resets: [{ venue_id: "a", category: "Music", freed_within_730d_count: 5, created_at: daysAgo(3) }],
    });
    expect(recent.alert).toBe(true);
  });

  it("use counts questions served even when a reset deleted their seen rows (F3)", () => {
    // 60 Science questions served this month: the loader hands over one row per served slot.
    const served = science.slice(0, 60).map((q) => ({ venue_id: "a", question_id: q.slug }));
    const runway = computeLiveTriviaRunway({
      venues: [{ id: "a", name: "A", hidden: false }],
      summary: [{ venue_id: "a", category: "Science", unseen_active: 60 }],
      seen: [...served, ...served, ...served],
      questions,
      resets: [],
      now: NOW,
    });
    const row = runway.venues[0].categories.find((c) => c.category === "Science");
    expect(row?.usePerMonth).toBe(60);
    expect(runway.categories.find((c) => c.category === "Science")).toMatchObject({ busiestUse: 60, floor: 60 });
  });

  it("a used_seen warning at an active venue counts repeat nights and alerts (F4)", () => {
    const base = {
      venues: [{ id: "a", name: "A", hidden: false }],
      summary: [],
      seen: [{ venue_id: "a", question_id: "music-120" }],
      questions: questions.map((q) => ({ ...q, created_at: daysAgo(5) })),
      resets: [],
      now: NOW,
    };
    const none = computeLiveTriviaRunway({ ...base, warnings: [] });
    expect(none.venues[0].repeatNights90).toBe(0);
    expect(none.alert).toBe(false);
    const recent = computeLiveTriviaRunway({
      ...base,
      warnings: [
        { venue_id: "a", used_seen: true, repeated_questions: false, created_at: daysAgo(3) },
        { venue_id: "a", used_seen: false, repeated_questions: false, created_at: daysAgo(2) },
        { venue_id: "a", used_seen: false, repeated_questions: true, created_at: daysAgo(60) },
      ],
    });
    expect(recent.venues[0].repeatNights90).toBe(2);
    expect(recent.alert).toBe(true);
    const old = computeLiveTriviaRunway({
      ...base,
      warnings: [{ venue_id: "a", used_seen: true, repeated_questions: false, created_at: daysAgo(45) }],
    });
    expect(old.venues[0].repeatNights90).toBe(1);
    expect(old.alert).toBe(false);
  });

  it("the alert follows the floor, not the 1.5x target", () => {
    const seen = science.slice(0, 90).map((q) => ({ venue_id: "a", question_id: q.slug })); // 30/mo
    const run = (count: number) =>
      computeLiveTriviaRunway({
        venues: [{ id: "a", name: "A", hidden: false }],
        summary: [{ venue_id: "a", category: "Science", unseen_active: 500 }],
        seen,
        // `count` Science questions published in the last 30 days, the rest long ago
        questions: questions.map((q) => ({
          ...q,
          created_at: daysAgo(q.category === "Science" && science.indexOf(q) < count ? 5 : 200),
        })),
        resets: [],
        warnings: [],
        now: NOW,
      });
    const between = run(35); // above floor 30, below target 45
    expect(between.categories.find((c) => c.category === "Science")).toMatchObject({ behind: true, belowFloor: false });
    expect(between.alert).toBe(false);
    const under = run(20);
    expect(under.categories.find((c) => c.category === "Science")?.belowFloor).toBe(true);
    expect(under.alert).toBe(true);
  });
});
