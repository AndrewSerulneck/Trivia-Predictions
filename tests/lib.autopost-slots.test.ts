import { describe, expect, it } from "vitest";
import { dueSlot, nextGameStart, nextSlots, slotsBetween, type AutopostPlan, type SlotPlace } from "@/lib/social/autopostSlots";
import type { OwnerSchedule } from "@/types";

// docs/instagram-growth-plan.md Phase C3: when an automatic post goes out. 2027 clock changes in New York: March 14 and November 7.

const NY = "America/New_York";
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const at = (iso: string) => Date.parse(iso);
const local = (ms: number, timeZone = NY) =>
  new Date(ms).toLocaleString("en-US", { timeZone, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

const trivia = (over: Partial<OwnerSchedule> = {}): OwnerSchedule => ({
  id: "s1",
  venueId: "venue-a",
  title: "Live Trivia",
  // Thursday, January 7, 8 PM.
  startTime: "2027-01-08T01:00:00.000Z",
  endTime: "2027-01-08T02:30:00.000Z",
  timezone: NY,
  recurringType: "weekly",
  recurringDays: ["thu"],
  windowMinutes: 90,
  isActive: true,
  createdAt: "",
  updatedAt: "",
  gameType: "live_trivia",
  ...over,
});
const oneOff = (over: Partial<OwnerSchedule> = {}) => trivia({ recurringType: "none", recurringDays: [], ...over });
const plan = (over: Partial<AutopostPlan> = {}): AutopostPlan => ({
  subject: "schedule", scheduleId: "s1", game: "live_trivia", cadence: "every_game", timing: "day_before", postHour: 17, postWeekday: null, ...over,
});
const placeOf = (schedule: OwnerSchedule | null = trivia()): SlotPlace => ({ schedule, timeZone: NY });
const times = (slots: { runAtMs: number }[]) => slots.map(({ runAtMs }) => local(runAtMs));

describe("scheduled games", () => {
  it("the day before at 5 PM and game day at noon, on the game's own clock", () => {
    const both = nextSlots(plan({ timing: "both" }), placeOf(), at("2027-01-05T12:00:00Z"), 3);
    expect(times(both)).toEqual(["Wed, Jan 6, 5:00 PM", "Thu, Jan 7, 5:00 PM", "Wed, Jan 13, 5:00 PM"]);
    expect(times(nextSlots(plan({ timing: "game_day", postHour: 12 }), placeOf(), at("2027-01-05T12:00:00Z")))).toEqual(["Thu, Jan 7, 12:00 PM"]);
    // The venue's zone doesn't matter to a game that has its own.
    const chicago = trivia({ timezone: "America/Chicago", startTime: "2027-01-08T02:00:00.000Z" });
    const [slot] = nextSlots(plan(), { schedule: chicago, timeZone: NY }, at("2027-01-05T12:00:00Z"));
    expect(local(slot.runAtMs, "America/Chicago")).toBe("Wed, Jan 6, 5:00 PM");
  });

  it.each([
    ["spring", "2027-03-10T12:00:00Z", ["Wed, Mar 10, 5:00 PM", "Wed, Mar 17, 5:00 PM"], 7 * DAY - HOUR],
    ["autumn", "2027-11-03T12:00:00Z", ["Wed, Nov 3, 5:00 PM", "Wed, Nov 10, 5:00 PM"], 7 * DAY + HOUR],
  ])("5 PM stays 5 PM over the %s clock change", (_name, from, expected, apart) => {
    const slots = nextSlots(plan(), placeOf(), at(from), 2);
    expect(times(slots)).toEqual(expected);
    expect(slots[1].runAtMs - slots[0].runAtMs).toBe(apart);
  });

  it("a daily game keeps one post a day across both clock changes: none lost, none doubled", () => {
    const daily = trivia({ recurringType: "daily", recurringDays: [], startTime: "2027-01-02T01:00:00.000Z" });
    for (const [from, to] of [["2027-03-11T05:00:00Z", "2027-03-18T03:59:00Z"], ["2027-11-04T04:00:00Z", "2027-11-11T04:59:00Z"]]) {
      const slots = slotsBetween(plan(), placeOf(daily), at(from), at(to));
      expect(new Set(slots.map(({ runDate }) => runDate)).size).toBe(7);
      expect(slots).toHaveLength(7);
      expect(slots.every(({ runAtMs }) => local(runAtMs).endsWith("5:00 PM"))).toBe(true);
    }
  });

  it("game day: an hour too near the game moves earlier, and a morning game gets none", () => {
    const next = (startTime: string, postHour: number) => times(nextSlots(plan({ timing: "game_day", postHour }), placeOf(oneOff({ startTime })), at("2027-01-05T12:00:00Z")));
    expect(next("2027-01-08T01:00:00.000Z", 20)).toEqual(["Thu, Jan 7, 6:00 PM"]);
    expect(next("2027-01-08T01:00:00.000Z", 19)).toEqual(["Thu, Jan 7, 7:00 PM"]);
    expect(next("2027-01-07T17:30:00.000Z", 12)).toEqual(["Thu, Jan 7, 10:00 AM"]);
    expect(next("2027-01-07T14:00:00.000Z", 12)).toEqual([]);
    // Just after midnight: "two hours before" would be another day.
    expect(next("2027-01-07T05:30:00.000Z", 12)).toEqual([]);
  });

  it("is open for three hours, and closes 10 minutes before the game", () => {
    const due = (now: string, over: Partial<AutopostPlan> = {}) => dueSlot(plan(over), placeOf(), at(now))?.key ?? null;
    expect(due("2027-01-06T21:59:59Z")).toBeNull();
    expect(due("2027-01-06T22:00:00Z")).toBe("schedule:s1:2027-01-07:day_before");
    expect(due("2027-01-07T00:59:59Z")).toBe("schedule:s1:2027-01-07:day_before");
    expect(due("2027-01-07T01:00:00Z")).toBeNull();
    const nearGame = { timing: "game_day", postHour: 19 } as const;
    expect(due("2027-01-08T00:49:00Z", nearGame)).toBe("schedule:s1:2027-01-07:game_day");
    expect(due("2027-01-08T00:50:00Z", nearGame)).toBeNull();
  });

  it("moving a game to another day is a new post; another hour of the same day is not", () => {
    const keyFor = (startTime: string) => nextSlots(plan(), placeOf(oneOff({ startTime })), at("2027-01-05T12:00:00Z"))[0].key;
    expect(keyFor("2027-01-08T02:00:00.000Z")).toBe(keyFor("2027-01-08T01:00:00.000Z"));
    expect(keyFor("2027-01-09T01:00:00.000Z")).not.toBe(keyFor("2027-01-08T01:00:00.000Z"));
  });

  it("weekly and monthly: the first game of each, named by the week or month so a moved game never posts again", () => {
    const twice = placeOf(trivia({ recurringDays: ["tue", "thu"], startTime: "2027-01-02T01:00:00.000Z" }));
    const weekly = nextSlots(plan({ cadence: "weekly" }), twice, at("2027-01-06T12:00:00Z"), 2);
    // This week's first was Tuesday: Thursday isn't a second one.
    expect(times(weekly)).toEqual(["Mon, Jan 11, 5:00 PM", "Mon, Jan 18, 5:00 PM"]);
    expect(weekly[0].key).toBe("schedule:s1:week:2027-01-11:day_before");
    const monthly = nextSlots(plan({ cadence: "monthly" }), twice, at("2027-01-20T12:00:00Z"), 2);
    expect(monthly.map(({ key }) => key)).toEqual(["schedule:s1:month:2027-02:day_before", "schedule:s1:month:2027-03:day_before"]);
    expect(times(monthly)).toEqual(["Mon, Feb 1, 5:00 PM", "Mon, Mar 1, 5:00 PM"]);
  });

  it("one post a day: with a game every night, today's game wins over tomorrow's", () => {
    const daily = trivia({ recurringType: "daily", recurringDays: [], startTime: "2027-01-02T01:00:00.000Z" });
    const slots = nextSlots(plan({ timing: "both" }), placeOf(daily), at("2027-01-05T12:00:00Z"), 3);
    expect(slots.map(({ key }) => key)).toEqual(["2027-01-05", "2027-01-06", "2027-01-07"].map((date) => `schedule:s1:${date}:game_day`));
  });

  it("a daily Story runs for the week before a one-off game and stops with it", () => {
    const story = plan({ cadence: "daily_story", timing: null, postHour: 12 });
    const slots = nextSlots(story, placeOf(oneOff()), at("2027-01-05T12:00:00Z"), 9);
    expect(times(slots)).toEqual(["Tue, Jan 5, 12:00 PM", "Wed, Jan 6, 12:00 PM", "Thu, Jan 7, 12:00 PM"]);
    expect(nextSlots(story, placeOf(oneOff()), at("2026-12-01T12:00:00Z"), 1).map(({ runDate }) => runDate)).toEqual(["2027-01-01"]);
  });

  it("finds a game months ahead, and none for a game that is over or gone", () => {
    const later = placeOf(trivia({ startTime: "2027-09-10T00:00:00.000Z" }));
    expect(times(nextSlots(plan(), later, at("2027-01-05T12:00:00Z")))).toEqual(["Wed, Sep 8, 5:00 PM"]);
    expect(nextGameStart(later.schedule!, at("2027-01-05T12:00:00Z"))).toBe(at("2027-09-10T00:00:00Z"));
    expect(nextSlots(plan(), placeOf(oneOff()), at("2027-01-08T12:00:00Z"))).toEqual([]);
    expect(nextGameStart(oneOff(), at("2027-01-08T12:00:00Z"))).toBeNull();
    expect(dueSlot(plan(), placeOf(null), at("2027-01-06T22:00:00Z"))).toBeNull();
  });
});

describe("games that are always open, and What's on", () => {
  const from = at("2027-01-05T12:00:00Z");
  it("weekly on the bar's day, monthly on the 1st, daily every day", () => {
    const place = placeOf(null);
    const weekly = nextSlots(plan({ subject: "whats_on", scheduleId: null, game: null, cadence: "weekly", timing: null, postWeekday: 1 }), place, from, 2);
    expect(times(weekly)).toEqual(["Mon, Jan 11, 5:00 PM", "Mon, Jan 18, 5:00 PM"]);
    expect(weekly[0].key).toBe("whats_on:week:2027-01-11");
    const monthly = nextSlots(plan({ subject: "whats_on", scheduleId: null, game: null, cadence: "monthly", timing: null }), place, from, 2);
    expect(times(monthly)).toEqual(["Mon, Feb 1, 5:00 PM", "Mon, Mar 1, 5:00 PM"]);
    const daily = nextSlots(plan({ subject: "game", scheduleId: null, game: "speed_trivia", cadence: "daily_story", timing: null }), place, from, 2);
    expect(daily.map(({ key }) => key)).toEqual(["game:speed_trivia:day:2027-01-05", "game:speed_trivia:day:2027-01-06"]);
  });

  it("Sunday belongs to the week before it", () => {
    const sunday = nextSlots(plan({ subject: "game", scheduleId: null, game: "speed_trivia", cadence: "weekly", timing: null, postWeekday: 0 }), placeOf(null), from)[0];
    expect([sunday.runDate, sunday.key]).toEqual(["2027-01-10", "game:speed_trivia:week:2027-01-04"]);
  });
});
