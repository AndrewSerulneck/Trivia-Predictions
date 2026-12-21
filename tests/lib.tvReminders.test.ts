// docs/tv-remote-control-plan.md Phase 6: when the TV's pop-ups, corner countdown and title card show (D4, D5, D19).
import { describe, expect, it } from "vitest";
import {
  INITIAL_TV_REMINDERS,
  TV_POPUP_MS,
  TV_START_GRACE_MS,
  reduceTvReminders,
  tvReminderChip,
  type TvReminderMemory,
} from "@/lib/tvReminders";
import type { TvView } from "@/lib/tvView";
import type { VenueScreenState, VenueScreenUpcoming } from "@/lib/venueScreen";

const MIN = 60_000;
const START = Date.parse("2026-12-14T20:00:00Z");
const before = (minutes: number) => START - minutes * MIN;

const game = (gameId = "g1", startMs = START) => ({ gameId, startsAt: new Date(startMs).toISOString(), title: "Trivia" });

type Screen = {
  mode?: "idle" | "waiting" | "live-trivia" | "live-trivia-pregame" | "category-blitz" | "snatchphrase";
  upcoming?: Partial<VenueScreenUpcoming>;
  updatedAt?: number;
  pregameId?: string;
};

const screen = ({ mode = "idle", upcoming, updatedAt = before(90), pregameId = "g1" }: Screen = {}) =>
  ({
    mode,
    updatedAt,
    pregame: mode === "live-trivia-pregame" ? { gameId: pregameId, startsAt: new Date(START).toISOString() } : undefined,
    upcoming: { liveTrivia: game(), categoryBlitzLive: false, snatchphraseLive: false, ...upcoming },
  }) as unknown as VenueScreenState;

/** A TV: keeps the memory between ticks, like the hook does. */
const tv = (view: TvView = "pickem") => {
  let memory: TvReminderMemory = INITIAL_TV_REMINDERS;
  let latest = screen();
  let now = before(90);
  return {
    at(nowMs: number, next?: Screen, options: { view?: TvView; canShow?: boolean } = {}) {
      now = nowMs;
      if (next) latest = screen({ updatedAt: nowMs, ...next });
      view = options.view ?? view;
      memory = reduceTvReminders(memory, { type: "tick", nowMs, view, state: latest, canShow: options.canShow ?? true });
      return memory;
    },
    act(type: "accept" | "dismiss" | "picked") {
      memory = reduceTvReminders(memory, { type });
      return memory;
    },
    chip: () => tvReminderChip(memory, view, latest, now),
    memory: () => memory,
  };
};

describe("Live Trivia reminders", () => {
  it("pops at 60 and at 30 minutes, 20 s each, once", () => {
    const t = tv();
    expect(t.at(before(60) - 1_000, {}).popup).toBeNull();
    expect(t.chip()).toBeNull();
    expect(t.at(before(60)).popup).toMatchObject({ kind: "live-trivia", key: "g1:60" });
    expect(t.chip()).toBeNull();
    expect(t.at(before(60) + TV_POPUP_MS - 1).popup).not.toBeNull();
    expect(t.at(before(60) + TV_POPUP_MS).popup).toBeNull();
    expect(t.chip()).not.toBeNull();
    expect(t.at(before(45)).popup).toBeNull();
    expect(t.at(before(30)).popup).toMatchObject({ key: "g1:30" });
    expect(t.at(before(29)).popup).toBeNull();
    expect(t.at(before(20)).popup).toBeNull();
  });

  it("the chip runs until the 15-minute switch", () => {
    const t = tv();
    t.at(before(40), {});
    t.act("dismiss");
    expect(t.chip()).toEqual({ startsAt: game().startsAt });
    t.at(before(30));
    t.act("dismiss");
    t.at(before(15) - 1_000);
    expect(t.chip()).not.toBeNull();
    t.at(before(15));
    expect(t.chip()).toBeNull();
    expect(t.at(before(14)).popup).toBeNull();
  });

  it("a missed poll can't miss an edge: the TV's own clock finds it", () => {
    const t = tv();
    t.at(before(70), {});
    expect(t.at(before(59.5)).popup).toMatchObject({ key: "g1:60" });
    // The 60-minute one leaves on this tick; the 30-minute one drops in on the next.
    expect(t.at(before(27)).popup).toBeNull();
    expect(t.at(before(27) + 1_000).popup).toMatchObject({ key: "g1:30" });
    expect(t.at(before(14)).popup).toBeNull();
    expect(t.chip()).toBeNull();
  });

  it("a TV switched on late gets the one reminder that's due", () => {
    expect(tv().at(before(20), {}).popup).toMatchObject({ key: "g1:30" });
    expect(tv().at(before(10), {}).popup).toBeNull();
  });

  it.each<TvView>(["auto", "live-trivia"])("a TV on %s gets none", (view) => {
    const t = tv(view);
    expect(t.at(before(60), {}).popup).toBeNull();
    expect(t.chip()).toBeNull();
  });

  it.each<TvView>(["pickem", "leaderboard", "prizes", "category-blitz", "snatchphrase"])("a TV on %s does", (view) => {
    expect(tv(view).at(before(60), {}).popup).toMatchObject({ kind: "live-trivia" });
  });

  it("waits for the stinger or the menu to get out of the way", () => {
    const t = tv();
    expect(t.at(before(60), {}, { canShow: false }).popup).toBeNull();
    expect(t.at(before(59)).popup).toMatchObject({ key: "g1:60" });
  });

  it("isn't repeated over a pre-game already up (a picked screen with nothing to show)", () => {
    expect(tv("prizes").at(before(40), { mode: "live-trivia-pregame" }).popup).toBeNull();
  });

  it("goes when the game is called off", () => {
    const t = tv();
    t.at(before(60), {});
    expect(t.at(before(60) + 2_000, { upcoming: { liveTrivia: null } }).popup).toBeNull();
    expect(t.chip()).toBeNull();
  });
});

describe("Show now on a Live Trivia reminder", () => {
  const accepted = () => {
    const t = tv();
    t.at(before(30), {});
    expect(t.act("accept").override).toMatchObject({ view: "live-trivia", gameId: "g1" });
    return t;
  };

  it("holds through the pre-game, the game and its final standings, then gives the screen back", () => {
    const t = accepted();
    expect(t.at(before(30) + 1_000).popup).toBeNull();
    expect(t.chip()).toBeNull();
    expect(t.at(before(29), { mode: "live-trivia-pregame" }).override).not.toBeNull();
    expect(t.at(START + MIN, { mode: "live-trivia", upcoming: { liveTrivia: null } }).override).not.toBeNull();
    expect(t.at(START + 40 * MIN, { mode: "idle", upcoming: { liveTrivia: game("g2", START + 7 * 24 * 60 * MIN) } }).override)
      .toBeNull();
  });

  it("isn't given up in the moment between the start and the game going live", () => {
    const t = accepted();
    const gap: Screen = { upcoming: { liveTrivia: null } };
    expect(t.at(START + 1_000, gap).override).not.toBeNull();
    expect(t.at(START + TV_START_GRACE_MS, gap).override).toBeNull();
  });

  it("ends if the game is called off, or the next game's pre-game is up", () => {
    expect(accepted().at(before(25), { upcoming: { liveTrivia: null } }).override).toBeNull();
    const t = accepted();
    const next = { liveTrivia: game("g2", START + 45 * MIN) };
    expect(t.at(START + 30 * MIN, { mode: "live-trivia-pregame", pregameId: "g2", upcoming: next }).override).toBeNull();
  });

  it("a screen picked from the menu replaces it", () => {
    const t = accepted();
    expect(t.act("picked").override).toBeNull();
  });
});

describe("Category Blitz and Snatchphrase pop-ups", () => {
  const blitz: Screen = { upcoming: { liveTrivia: null, categoryBlitzLive: true } };
  const quiet: Screen = { upcoming: { liveTrivia: null } };
  const t0 = before(300);

  it("once per sitting: not again until nobody has played for 15 minutes", () => {
    const t = tv();
    expect(t.at(t0, blitz).popup).toMatchObject({ kind: "game", game: "category-blitz", key: "category-blitz:0" });
    t.act("dismiss");
    expect(t.at(t0 + MIN, blitz).popup).toBeNull();
    t.at(t0 + 2 * MIN, quiet);
    expect(t.at(t0 + 16 * MIN, blitz).popup).toBeNull();
    t.at(t0 + 17 * MIN, quiet);
    t.at(t0 + 32 * MIN, quiet);
    expect(t.at(t0 + 33 * MIN, blitz).popup).toMatchObject({ key: "category-blitz:1" });
  });

  it("Show now holds the game for the sitting, then gives the screen back", () => {
    const t = tv();
    t.at(t0, blitz);
    expect(t.act("accept").override).toEqual({ view: "category-blitz" });
    expect(t.at(t0 + MIN, { mode: "category-blitz", ...blitz }).override).not.toBeNull();
    t.at(t0 + 5 * MIN, { mode: "waiting", ...quiet });
    expect(t.at(t0 + 19 * MIN).override).not.toBeNull();
    expect(t.at(t0 + 20 * MIN).override).toBeNull();
  });

  it("goes after 20 s, or as soon as the round is gone", () => {
    const t = tv();
    t.at(t0, blitz);
    expect(t.at(t0 + TV_POPUP_MS).popup).toBeNull();
    const other = tv();
    other.at(t0, blitz);
    expect(other.at(t0 + 2_000, quiet).popup).toBeNull();
  });

  it("never on Auto, nor for the game the TV is set to or showing", () => {
    expect(tv("auto").at(t0, blitz).popup).toBeNull();
    expect(tv("category-blitz").at(t0, blitz).popup).toBeNull();
    expect(tv("prizes").at(t0, { mode: "category-blitz", ...blitz }).popup).toBeNull();
    expect(tv("live-trivia").at(t0, blitz).popup).not.toBeNull();
    expect(tv("snatchphrase").at(t0, blitz).popup).not.toBeNull();
  });

  it("a TV that was showing the game doesn't pop it up after another screen is picked", () => {
    const t = tv("category-blitz");
    t.at(t0, { mode: "category-blitz", ...blitz });
    expect(t.at(t0 + MIN, { mode: "idle", ...blitz }, { view: "pickem" }).popup).toBeNull();
  });

  it("what's under the intro stinger isn't counted as seen (a reload opens on the server's Auto screen)", () => {
    const t = tv();
    t.at(t0, { mode: "category-blitz", ...blitz }, { canShow: false });
    expect(t.at(t0 + 5_000, { mode: "idle", ...blitz }).popup).toMatchObject({ game: "category-blitz" });
  });

  it.each(["live-trivia", "live-trivia-pregame"] as const)("never over %s", (mode) => {
    expect(tv().at(t0, { mode, ...blitz }).popup).toBeNull();
  });

  it("one at a time, the Live Trivia reminder first", () => {
    const t = tv();
    const both: Screen = { upcoming: { categoryBlitzLive: true, snatchphraseLive: true } };
    expect(t.at(before(60), both).popup).toMatchObject({ kind: "live-trivia" });
    expect(t.at(before(60) + TV_POPUP_MS).popup).toBeNull();
    expect(t.at(before(60) + TV_POPUP_MS + 1_000).popup).toMatchObject({ game: "category-blitz" });
    t.act("dismiss");
    expect(t.at(before(60) + TV_POPUP_MS + 2_000).popup).toMatchObject({ game: "snatchphrase" });
  });
});

describe("the 15-minute title card", () => {
  const pregame: Screen = { mode: "live-trivia-pregame" };

  it("plays as a set screen switches to the pre-game", () => {
    const t = tv();
    t.at(before(20), {});
    expect(t.at(before(15), pregame).switchCard).toEqual({ gameId: "g1", startsAt: game().startsAt });
    expect(t.at(before(14)).switchCard).not.toBeNull();
    expect(t.at(START, { mode: "live-trivia" }).switchCard).toBeNull();
  });

  it("not for a page that opens on the pre-game, a TV on Auto, or the 60-minute pre-game", () => {
    expect(tv().at(before(14), pregame).switchCard).toBeNull();
    const auto = tv("auto");
    auto.at(before(20), {});
    expect(auto.at(before(15), pregame).switchCard).toBeNull();
    const fallback = tv("prizes");
    fallback.at(before(70), {});
    expect(fallback.at(before(60), pregame).switchCard).toBeNull();
  });
});

it("returns the same memory when nothing changed, so a tick costs no render", () => {
  const t = tv();
  const first = t.at(before(90), {});
  expect(t.at(before(89))).toBe(first);
});
