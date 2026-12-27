import { afterEach, describe, expect, it, vi } from "vitest";
import { whatsOn, type WhatsOnRange } from "@/lib/promo/posts/whatsOn";
import type { OwnerSchedule } from "@/types";

// "What's on" (docs/instagram-growth-plan.md Phase B2): what a bar's list says for the next 7 days or a month.

const NY = "America/New_York";
// Thu Nov 5 2026, 8 PM in New York.
const schedule = (overrides: Partial<OwnerSchedule> = {}): OwnerSchedule => ({
  id: "s1",
  venueId: "v1",
  title: "Trivia",
  startTime: "2026-11-06T01:00:00.000Z",
  endTime: "2026-11-06T03:00:00.000Z",
  timezone: NY,
  recurringType: "weekly",
  recurringDays: ["thu"],
  windowMinutes: 120,
  isActive: true,
  createdAt: "2026-10-01T00:00:00.000Z",
  updatedAt: "2026-10-01T00:00:00.000Z",
  gameType: "live_trivia",
  ...overrides,
});
const once = (startTime: string, overrides: Partial<OwnerSchedule> = {}) =>
  schedule({ id: startTime, recurringType: "none", recurringDays: [], startTime, endTime: new Date(Date.parse(startTime) + 7_200_000).toISOString(), ...overrides });
const list = (schedules: OwnerSchedule[], now: string, range: WhatsOnRange = "week") => whatsOn({ schedules, prizes: [], nowMs: Date.parse(now), range });
const trivia = (...args: Parameters<typeof list>) => list(...args)?.rows.filter(({ name }) => name === "Live Trivia") ?? [];

afterEach(() => vi.unstubAllEnvs());

describe("What's on this week", () => {
  it("lists scheduled games soonest first, then the ones always open", () => {
    const crowd = schedule({ id: "s2", gameType: "crowd_sourced", startTime: "2026-11-05T01:00:00.000Z", endTime: "2026-11-05T02:00:00.000Z", recurringDays: ["wed"] });
    const subject = list([schedule(), crowd], "2026-11-09T15:00:00Z")!;
    expect(subject.title).toEqual(["What's on", "this week"]);
    expect(subject.rows.slice(0, 2)).toEqual([
      { day: "Wed", name: "Crowd Sourced", time: "8 PM" },
      { day: "Thu", name: "Live Trivia", time: "8 PM" },
    ]);
    expect(subject.rows.slice(2).every(({ day }) => day === "Daily" || day === "Weekly")).toBe(true);
  });

  it("names the days", () => {
    const days = (recurringDays: string[]) => trivia([schedule({ recurringDays })], "2026-11-09T15:00:00Z")[0].day;
    expect(days(["tue", "thu"])).toBe("Tue & Thu");
    expect(days(["mon", "tue", "wed", "thu", "fri"])).toBe("Mon–Fri");
    expect(days(["mon", "wed", "sat"])).toBe("Mon, Wed, Sat");
    expect(days(["mon", "wed", "thu", "sat"])).toBe("4 days");
    expect(trivia([schedule({ recurringType: "daily", recurringDays: [] })], "2026-11-09T15:00:00Z")[0].day).toBe("Daily");
  });

  it("keeps the bar's own clock when the clocks change", () => {
    // Sun Nov 1 2026 is the change. A game set in October still says 8 PM.
    const october = schedule({ startTime: "2026-10-09T00:00:00.000Z", endTime: "2026-10-09T02:00:00.000Z" });
    expect(trivia([october], "2026-10-30T15:00:00Z")).toEqual([{ day: "Thu", name: "Live Trivia", time: "8 PM" }]);
  });

  it("lists a game being played now, and drops one that is over, off, or more than a week away", () => {
    expect(trivia([once("2026-11-10T01:00:00.000Z")], "2026-11-10T02:00:00Z")).toHaveLength(1);
    expect(trivia([once("2026-11-10T01:00:00.000Z")], "2026-11-10T04:00:00Z")).toHaveLength(0);
    expect(trivia([schedule({ isActive: false })], "2026-11-09T15:00:00Z")).toHaveLength(0);
    expect(trivia([once("2026-11-25T01:00:00.000Z")], "2026-11-09T15:00:00Z")).toHaveLength(0);
    // A weekly game that only starts next month.
    expect(trivia([schedule({ startTime: "2026-12-04T01:00:00.000Z", endTime: "2026-12-04T03:00:00.000Z" })], "2026-11-09T15:00:00Z")).toHaveLength(0);
  });

  it("still lists Category Blitz as open every day when its one scheduled game is further off", () => {
    vi.stubEnv("NEXT_PUBLIC_CATEGORY_BLITZ_CONTINUOUS_DEFAULT", "true");
    const later = once("2026-12-04T01:00:00.000Z", { gameType: "category_blitz" });
    expect(list([later], "2026-11-09T15:00:00Z")!.rows).toContainEqual({ day: "Daily", name: "Category Blitz", time: "Any time" });
  });
});

describe("What's on out of season", () => {
  const nfl = (now: string, range: WhatsOnRange = "week") => (list([schedule()], now, range)?.rows ?? []).some(({ name }) => name === "NFL Pick 'Em");

  it("lists NFL Pick 'Em only while the regular season is on", () => {
    // 2026: kickoff Thu Sep 10, last games Mon Jan 11.
    expect([nfl("2026-09-02T15:00:00Z"), nfl("2026-09-04T15:00:00Z"), nfl("2026-12-26T15:00:00Z"), nfl("2027-01-11T15:00:00Z")]).toEqual([false, true, true, true]);
    expect([nfl("2027-01-13T15:00:00Z"), nfl("2027-06-10T15:00:00Z")]).toEqual([false, false]);
    expect([nfl("2026-12-28T15:00:00Z", "month"), nfl("2027-01-28T15:00:00Z", "month")]).toEqual([true, false]);
  });

  it("counts the games that are always open, so a bar with nothing scheduled still has a list", () => {
    expect(list([], "2027-06-10T15:00:00Z")!.rows.map(({ name }) => name)).toEqual(["Pick 'Em", "Speed Trivia", "Prop Bingo", "Fantasy Sports"]);
  });
});

describe("What's on in a month", () => {
  it("names weekly days in full and one-offs by date", () => {
    const subject = list([schedule(), once("2026-11-21T01:00:00.000Z", { gameType: "crowd_sourced" })], "2026-11-06T15:00:00Z", "month")!;
    expect(subject.title[1]).toBe("in November");
    expect(subject.rows).toContainEqual({ day: "Thursdays", name: "Live Trivia", time: "8 PM" });
    expect(subject.rows).toContainEqual({ day: "Nov 20", name: "Crowd Sourced", time: "8 PM" });
  });

  it("is about next month in the last week, over the new year too", () => {
    const january = once("2027-01-17T01:00:00.000Z");
    const december = once("2026-12-30T01:00:00.000Z", { id: "dec" });
    const subject = list([january, december], "2026-12-26T15:00:00Z", "month")!;
    expect(subject.title[1]).toBe("in January");
    expect(subject.rows.filter(({ name }) => name === "Live Trivia").map(({ day }) => day)).toEqual(["Jan 16"]);
  });

  it("includes a weekly game that starts later in the month", () => {
    const later = schedule({ startTime: "2026-11-27T01:00:00.000Z", endTime: "2026-11-27T03:00:00.000Z" });
    expect(trivia([later], "2026-11-02T15:00:00Z", "month")).toEqual([{ day: "Thursdays", name: "Live Trivia", time: "8 PM" }]);
  });
});
