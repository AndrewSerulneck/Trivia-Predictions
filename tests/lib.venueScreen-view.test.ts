// The screen each TV picked (docs/tv-remote-control-plan.md Phase 4: D1, D4, D10, D11, D18). Auto is pinned to the
// pre-Phase-4 output byte for byte; every other view is a precedence table over the same fixtures.
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/categoryBlitz", () => ({
  driveVenueCategoryBlitz: vi.fn(),
  getRoundResults: vi.fn(),
  peekCategoryBlitz: vi.fn(),
}));
vi.mock("@/lib/liveShowdownEngine", () => ({ getLiveShowdownState: vi.fn() }));
vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: null }));
vi.mock("@/lib/venues", () => ({ getVenueById: vi.fn() }));
vi.mock("@/lib/venueScreenCarousel", async () => ({
  ...(await vi.importActual<typeof import("@/lib/venueScreenCarouselShared")>("@/lib/venueScreenCarouselShared")),
  getVenueScreenCarousel: vi.fn(),
}));

import { peekCategoryBlitz } from "@/lib/categoryBlitz";
import { getLiveShowdownState } from "@/lib/liveShowdownEngine";
import { DEFAULT_TV_VIEW, parseTvView, TV_VIEWS, type TvView } from "@/lib/tvView";
import {
  getVenueScreenState,
  selectVenueScreenState,
  venueScreenWillBeIdle,
  type VenueScreenSelectionInput,
  type VenueScreenState,
} from "@/lib/venueScreen";
import { getVenueScreenCarousel } from "@/lib/venueScreenCarousel";
import { EMPTY_CAROUSEL, type VenueScreenCarouselData } from "@/lib/venueScreenCarouselShared";
import { applyVenueScreenDebugMode } from "@/lib/venueScreenDebug";
import {
  getVenueScreenPollIntervalMs,
  isGoLiveTransition,
  LIVE_TRIVIA_PREGAME_LEAD_MS,
  LIVE_TRIVIA_PREGAME_PRIORITY_MS,
  parseVenueScreenDebugMode,
} from "@/lib/venueScreenTiming";
import { getVenueById } from "@/lib/venues";
import {
  activeLive,
  blitzRound,
  fullCarousel,
  inactiveLive,
  MIN,
  noBlitz,
  START_ISO,
  startMs,
  venue,
  venueScreenCases,
} from "@/tests/helpers/venueScreenFixtures";

const golden = JSON.parse(readFileSync("tests/fixtures/venue-screen/auto-golden.json", "utf8")) as Record<
  string,
  unknown
>;

const withoutUpcoming = (state: VenueScreenState) => {
  const { upcoming: _upcoming, ...rest } = state;
  return rest;
};

/** One short word per screen, so the table below reads at a glance. */
const shortOf = (state: VenueScreenState): string => {
  if (state.mode === "idle") return state.idle.heldSlide ? `held:${state.idle.heldSlide}` : "idle";
  if (state.mode === "waiting") return `wait:${state.waiting.game}`;
  if (state.mode === "live-trivia-pregame") return "pregame";
  return state.mode;
};

const pick = (input: VenueScreenSelectionInput, view: TvView) =>
  selectVenueScreenState({ ...input, view, snatchphraseEnabled: true });

describe("Auto is today's screen, byte for byte (Phase 4 step 2)", () => {
  it("has a golden answer for every fixture", () => {
    expect(Object.keys(golden).sort()).toEqual(venueScreenCases().map(([name]) => name).sort());
  });

  it.each(venueScreenCases())("%s", (name, input) => {
    const expected = JSON.stringify(golden[name]);
    expect(JSON.stringify(withoutUpcoming(selectVenueScreenState(input)))).toBe(expected);
    expect(JSON.stringify(withoutUpcoming(selectVenueScreenState({ ...input, view: "auto" })))).toBe(expected);
    // The Snatchphrase switch changes nothing on Auto (the room is only shown while live, as before).
    expect(
      JSON.stringify(withoutUpcoming(selectVenueScreenState({ ...input, view: "auto", snatchphraseEnabled: false }))),
    ).toBe(expected);
  });

  it("never holds a slide or shows a waiting screen", () => {
    for (const [, input] of venueScreenCases()) {
      const state = selectVenueScreenState(input);
      expect(state.mode).not.toBe("waiting");
      if (state.mode === "idle") expect(state.idle).not.toHaveProperty("heldSlide");
    }
  });
});

describe("precedence per picked screen (D4, D11, D18)", () => {
  // Columns: live-trivia, pickem, leaderboard, prizes, category-blitz, snatchphrase.
  const table: Record<string, [string, string, string, string, string, string]> = {
    "idle, nothing scheduled, empty carousel": ["idle", "idle", "idle", "idle", "wait:category-blitz", "wait:snatchphrase"],
    "idle, game in 3 h, full carousel": ["held:next", "held:pick-em", "held:all-time", "held:prizes", "wait:category-blitz", "wait:snatchphrase"],
    "pre-game 59 min": ["pregame", "held:pick-em", "held:all-time", "held:prizes", "wait:category-blitz", "wait:snatchphrase"],
    "pre-game 30 min": ["pregame", "held:pick-em", "held:all-time", "held:prizes", "wait:category-blitz", "wait:snatchphrase"],
    "pre-game exactly 15 min": ["pregame", "pregame", "pregame", "pregame", "pregame", "pregame"],
    "pre-game 10 min": ["pregame", "pregame", "pregame", "pregame", "pregame", "pregame"],
    "pre-game 30 min + Category Blitz round": ["pregame", "held:pick-em", "held:all-time", "held:prizes", "category-blitz", "wait:snatchphrase"],
    "pre-game 10 min + Category Blitz round": ["pregame", "pregame", "pregame", "pregame", "pregame", "pregame"],
    "pre-game 30 min + Snatchphrase": ["pregame", "held:pick-em", "held:all-time", "held:prizes", "wait:category-blitz", "snatchphrase"],
    "Live Trivia question": ["live-trivia", "live-trivia", "live-trivia", "live-trivia", "live-trivia", "live-trivia"],
    "Live Trivia reveal": ["live-trivia", "live-trivia", "live-trivia", "live-trivia", "live-trivia", "live-trivia"],
    "Live Trivia round break": ["live-trivia", "live-trivia", "live-trivia", "live-trivia", "live-trivia", "live-trivia"],
    "Live Trivia final standings": ["live-trivia", "live-trivia", "live-trivia", "live-trivia", "live-trivia", "live-trivia"],
    // No game scheduled: the Live Trivia screen has nothing to show, so Auto (which shows the round in play).
    "Category Blitz round, no game": ["category-blitz", "held:pick-em", "held:all-time", "held:prizes", "category-blitz", "wait:snatchphrase"],
    "Category Blitz results": ["held:next", "held:pick-em", "held:all-time", "held:prizes", "category-blitz", "wait:snatchphrase"],
    // Switched off (D44): the Category Blitz screen falls back to Auto, which shows idle.
    "Category Blitz switched off": ["held:next", "held:pick-em", "held:all-time", "held:prizes", "idle", "wait:snatchphrase"],
    "Snatchphrase, game in 3 h": ["held:next", "held:pick-em", "held:all-time", "held:prizes", "wait:category-blitz", "snatchphrase"],
    "Category Blitz + Snatchphrase": ["held:next", "held:pick-em", "held:all-time", "held:prizes", "category-blitz", "snatchphrase"],
    "Squares (reserved on)": ["held:next", "held:pick-em", "held:all-time", "held:prizes", "wait:category-blitz", "wait:snatchphrase"],
    // The start time passed but the engine hasn't gone live: no game ahead, so the Live Trivia screen is Auto.
    "game started, not active yet": ["idle", "held:pick-em", "held:all-time", "held:prizes", "wait:category-blitz", "wait:snatchphrase"],
  };
  const views: TvView[] = ["live-trivia", "pickem", "leaderboard", "prizes", "category-blitz", "snatchphrase"];

  it("covers every fixture", () => {
    expect(Object.keys(table).sort()).toEqual(venueScreenCases().map(([name]) => name).sort());
  });

  it.each(venueScreenCases())("%s", (name, input) => {
    expect(views.map((view) => shortOf(pick(input, view)))).toEqual(table[name]);
  });

  it("matches what Auto shows whenever it falls back", () => {
    for (const [name, input] of venueScreenCases()) {
      views.forEach((view, column) => {
        const short = table[name][column];
        if (short.startsWith("held:") || short.startsWith("wait:") || short === view) return; // its own screen
        if (view === "live-trivia" && short === "pregame") return; // its own hour, not a fallback
        expect(withoutUpcoming(pick(input, view)), `${name} / ${view}`).toEqual(withoutUpcoming(selectVenueScreenState(input)));
      });
    }
  });
});

describe("a held slide with nothing to show falls back to Auto (D11)", () => {
  const far = startMs - 180 * MIN;
  const base: VenueScreenSelectionInput = {
    venue,
    liveTrivia: inactiveLive(),
    categoryBlitz: noBlitz,
    idle: { sponsorSlots: [], carousel: EMPTY_CAROUSEL },
    categoryBlitzEnabled: true,
    reservedGamesEnabled: false,
    updatedAt: far,
  };

  const cases: Array<[TvView, VenueScreenCarouselData]> = [
    ["pickem", { ...fullCarousel(far), pickEm: null }],
    ["pickem", { ...fullCarousel(far), pickEm: { games: [], leaders: null } }],
    ["leaderboard", { ...fullCarousel(far), allTimeLeaderboard: null }],
    ["leaderboard", { ...fullCarousel(far), allTimeLeaderboard: [] }],
    ["prizes", { ...fullCarousel(far), prizes: null }],
    ["prizes", { ...fullCarousel(far), prizes: [] }],
  ];
  it.each(cases)("%s with nothing on its slide", (view, carousel) => {
    const state = pick({ ...base, idle: { sponsorSlots: [], carousel } }, view);
    expect(shortOf(state)).toBe("idle");
    // …which is the whole rotation, so the slides that do have something still show.
    expect(withoutUpcoming(state)).toEqual(withoutUpcoming(selectVenueScreenState({ ...base, idle: { sponsorSlots: [], carousel } })));
  });

  it("shows the round in play while the picked slide has nothing (Auto's precedence)", () => {
    const state = pick({ ...base, categoryBlitz: blitzRound(far) }, "pickem");
    expect(state.mode).toBe("category-blitz");
  });

  it("holds the slide again as soon as it has something", () => {
    expect(shortOf(pick({ ...base, idle: { carousel: fullCarousel(far) } }, "pickem"))).toBe("held:pick-em");
  });

  it("keeps the carousel data on a held slide (ticker and corner QR follow the slide)", () => {
    const state = pick({ ...base, idle: { sponsorSlots: [], carousel: fullCarousel(far) } }, "pickem");
    if (state.mode !== "idle") throw new Error("expected idle");
    expect(state.idle.pickEm?.games.length).toBeGreaterThan(0);
    expect(state.idle.nextLiveTrivia?.startsAt).toBe(START_ISO);
  });

  it("sends the Snatchphrase screen to Auto while Snatchphrase is switched off", () => {
    const state = selectVenueScreenState({ ...base, view: "snatchphrase", snatchphraseEnabled: false });
    expect(state.mode).toBe("idle");
  });
});

describe("the 15-minute edge (D4)", () => {
  const input = (nowMs: number, view: TvView): VenueScreenSelectionInput => ({
    venue,
    view,
    liveTrivia: inactiveLive(),
    categoryBlitz: noBlitz,
    idle: { carousel: fullCarousel(nowMs) },
    snatchphraseEnabled: true,
    categoryBlitzEnabled: true,
    reservedGamesEnabled: false,
    updatedAt: nowMs,
  });
  const edge = startMs - LIVE_TRIVIA_PREGAME_PRIORITY_MS;

  it.each(["pickem", "leaderboard", "prizes", "category-blitz", "snatchphrase"] as const)(
    "%s: its own screen until 15:00, then the pre-game",
    (view) => {
      expect(selectVenueScreenState(input(edge - 1_000, view)).mode).not.toBe("live-trivia-pregame");
      expect(selectVenueScreenState(input(edge, view)).mode).toBe("live-trivia-pregame");
      expect(selectVenueScreenState(input(startMs - 1_000, view)).mode).toBe("live-trivia-pregame");
    },
  );

  it("the Live Trivia screen keeps the whole pre-game hour", () => {
    const hourEdge = startMs - LIVE_TRIVIA_PREGAME_LEAD_MS;
    expect(shortOf(selectVenueScreenState(input(hourEdge - 1_000, "live-trivia")))).toBe("held:next");
    expect(selectVenueScreenState(input(hourEdge, "live-trivia")).mode).toBe("live-trivia-pregame");
  });

  it("the pre-game it switches to is the same screen Auto shows", () => {
    expect(selectVenueScreenState(input(edge, "pickem"))).toEqual(selectVenueScreenState(input(edge, "auto")));
  });
});

describe("back to the picked screen after the final standings", () => {
  it("shows the game through its final standings, then the picked screen again", () => {
    const after = startMs + 120 * MIN;
    const final = pick(
      {
        venue,
        liveTrivia: activeLive({ isFinalResultsWindow: true }),
        categoryBlitz: noBlitz,
        idle: { carousel: fullCarousel(after) },
        updatedAt: after,
      },
      "pickem",
    );
    expect(final.mode).toBe("live-trivia");
    if (final.mode === "live-trivia") expect(final.liveTrivia.phase).toBe("final");

    const nextWeek = new Date(startMs + 7 * 24 * 60 * MIN).toISOString();
    const next = pick(
      {
        venue,
        liveTrivia: inactiveLive(nextWeek),
        categoryBlitz: noBlitz,
        idle: { carousel: fullCarousel(after + 60_000) },
        updatedAt: after + 60_000,
      },
      "pickem",
    );
    expect(shortOf(next)).toBe("held:pick-em");
  });
});

describe("`upcoming` on every answer (Phase 4 step 4)", () => {
  it.each(venueScreenCases())("%s", (name, input) => {
    for (const view of TV_VIEWS) {
      const { upcoming } = pick(input, view);
      expect(upcoming, `${name} / ${view}`).toBeDefined();
      const active = input.liveTrivia.isGameActive;
      const scheduled = !active && (input.liveTrivia as { nextSchedule: unknown }).nextSchedule !== null;
      const ahead = scheduled && input.updatedAt < startMs;
      expect(upcoming?.liveTrivia ?? null).toEqual(
        ahead ? { gameId: "sched-1:2026-07-02", startsAt: START_ISO, title: "Thursday Live Trivia" } : null,
      );
      const blitzOn = (input.categoryBlitzEnabled ?? true) && input.categoryBlitz.session !== null;
      expect(upcoming?.categoryBlitzLive).toBe(blitzOn);
      expect(upcoming?.snatchphraseLive).toBe(Boolean(input.snatchphrase?.live));
    }
  });

  it("is null when nothing is scheduled", () => {
    const state = selectVenueScreenState({
      venue,
      liveTrivia: inactiveLive(null),
      categoryBlitz: noBlitz,
      updatedAt: startMs,
    });
    expect(state.upcoming).toEqual({ liveTrivia: null, categoryBlitzLive: false, snatchphraseLive: false });
  });

  it("rides along on the `?mode=` fixtures", () => {
    const real = selectVenueScreenState({ venue, liveTrivia: inactiveLive(), categoryBlitz: noBlitz, updatedAt: startMs - 3 * 60 * MIN });
    for (const mode of ["live-trivia", "category-blitz", "snatchphrase", "carousel", "category-blitz-waiting"] as const) {
      expect(applyVenueScreenDebugMode(real, mode, real.updatedAt).upcoming).toEqual(real.upcoming);
    }
  });
});

describe("the view parameter", () => {
  it.each([
    [undefined, "auto"],
    [null, "auto"],
    ["", "auto"],
    ["bogus", "auto"],
    ["squares", "auto"], // off every display (D12)
    ["bracket", "auto"],
    ["pickem", "pickem"],
    [" PickEm ", "pickem"],
    [["leaderboard", "prizes"], "leaderboard"],
    ["category-blitz", "category-blitz"],
    ["catchphrase", "snatchphrase"], // a TV's saved pick from before the 2026-12 rename (CR1.1; removed in Phase R)
    [" CatchPhrase ", "snatchphrase"],
  ])("%j → %s", (raw, expected) => {
    expect(parseTvView(raw)).toBe(expected);
  });

  it("lists the menu's screens in order, Auto first (D3, D12)", () => {
    expect(TV_VIEWS).toEqual(["auto", "live-trivia", "pickem", "leaderboard", "prizes", "category-blitz", "snatchphrase"]);
    expect(DEFAULT_TV_VIEW).toBe("auto");
  });

  it("is read by the state route, kept in the cache key and counted", () => {
    const route = readFileSync("app/api/venue-screen/state/route.ts", "utf8");
    expect(route).toContain('parseTvView(url.searchParams.get("view"))');
    expect(route).toContain("getVenueScreenState(venueId, nowMs, view, nightOnScreen)");
    expect(route).toMatch(/countVenueScreenStateRequest\(\{\s*mode: screenState\.mode,\s*view,/);
    // Shared caching stays per URL, and `view` is in the URL: no Vary or cookie games.
    expect(route).not.toMatch(/Vary|cookies\(/);
    expect(route).toMatch(/screenState\.mode === "waiting"\) &&\s*!debugMode/);
  });
});

describe("the waiting screen (D18)", () => {
  const far = startMs - 180 * MIN;

  it("is a `?mode=` fixture for both games", () => {
    expect(parseVenueScreenDebugMode("category-blitz-waiting")).toBe("category-blitz-waiting");
    expect(parseVenueScreenDebugMode("snatchphrase-waiting")).toBe("snatchphrase-waiting");
    expect(parseVenueScreenDebugMode("waiting")).toBeNull();
    const idle = selectVenueScreenState({ venue, liveTrivia: inactiveLive(), categoryBlitz: noBlitz, updatedAt: far });
    const state = applyVenueScreenDebugMode(idle, "snatchphrase-waiting", far);
    expect(state.mode === "waiting" && state.waiting.game).toBe("snatchphrase");
  });

  it("polls like idle and wakes for the 15-minute switch", () => {
    const waiting = pick({ venue, liveTrivia: inactiveLive(), categoryBlitz: noBlitz, updatedAt: far }, "category-blitz");
    expect(getVenueScreenPollIntervalMs(waiting)).toBe(20_000);
    const nearEdge = startMs - LIVE_TRIVIA_PREGAME_PRIORITY_MS - 5_000;
    const soon = pick({ venue, liveTrivia: inactiveLive(), categoryBlitz: noBlitz, updatedAt: nearEdge }, "category-blitz");
    expect(getVenueScreenPollIntervalMs(soon)).toBe(5_000);
  });

  it("a held slide also wakes for the 15-minute switch; Auto's idle pacing is unchanged", () => {
    const nearEdge = startMs - LIVE_TRIVIA_PREGAME_PRIORITY_MS - 7_000;
    const held = pick(
      { venue, liveTrivia: inactiveLive(), categoryBlitz: noBlitz, idle: { carousel: fullCarousel(nearEdge) }, updatedAt: nearEdge },
      "pickem",
    );
    expect(getVenueScreenPollIntervalMs(held)).toBe(7_000);
    const nearHour = startMs - LIVE_TRIVIA_PREGAME_LEAD_MS - 3_000;
    const auto = selectVenueScreenState({ venue, liveTrivia: inactiveLive(), categoryBlitz: noBlitz, updatedAt: nearHour });
    expect(getVenueScreenPollIntervalMs(auto)).toBe(3_000);
    const farAuto = selectVenueScreenState({ venue, liveTrivia: inactiveLive(), categoryBlitz: noBlitz, updatedAt: far });
    expect(getVenueScreenPollIntervalMs(farAuto)).toBe(20_000);
  });

  it("a round starting from the waiting screen is a go-live moment", () => {
    expect(isGoLiveTransition("waiting", "category-blitz")).toBe(true);
    expect(isGoLiveTransition("waiting", "snatchphrase")).toBe(true);
    expect(isGoLiveTransition("waiting", "live-trivia-pregame")).toBe(false);
  });
});

describe("getVenueScreenState reads only what the picked screen needs", () => {
  const far = startMs - 180 * MIN;
  const awake = () => {
    const blitz = blitzRound(far);
    vi.mocked(peekCategoryBlitz).mockResolvedValue({
      continuousConfig: { roundDurationSeconds: 90, intermissionSeconds: 30 } as never,
      session: blitz.session,
      latestRound: blitz.round,
      awake: true,
    } as never);
  };

  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SNATCHPHRASE_ENABLED", "");
    vi.mocked(getVenueById).mockResolvedValue({ id: "venue-1", name: "Hightop Pub" } as never);
    vi.mocked(getLiveShowdownState).mockResolvedValue(inactiveLive() as never);
    vi.mocked(getVenueScreenCarousel).mockReset();
    vi.mocked(getVenueScreenCarousel).mockResolvedValue(fullCarousel(far));
    vi.mocked(peekCategoryBlitz).mockResolvedValue({
      continuousConfig: {} as never,
      session: null,
      latestRound: null,
      awake: false,
    } as never);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("Auto with a round in play skips the carousel, as before", async () => {
    awake();
    const state = await getVenueScreenState("venue-1", far);
    expect(state?.mode).toBe("category-blitz");
    expect(getVenueScreenCarousel).not.toHaveBeenCalled();
  });

  it("Pick 'Em with a round in play reads the carousel and holds its slide", async () => {
    awake();
    const state = await getVenueScreenState("venue-1", far, "pickem");
    expect(getVenueScreenCarousel).toHaveBeenCalledTimes(1);
    expect(state && shortOf(state)).toBe("held:pick-em");
    expect(state?.upcoming?.categoryBlitzLive).toBe(true);
  });

  it("the waiting screen reads no carousel", async () => {
    const state = await getVenueScreenState("venue-1", far, "category-blitz");
    expect(state?.mode).toBe("waiting");
    expect(getVenueScreenCarousel).not.toHaveBeenCalled();
  });

  it("no picked screen reads the carousel during a game or the last 15 minutes", async () => {
    vi.mocked(getLiveShowdownState).mockResolvedValue(activeLive() as never);
    for (const view of TV_VIEWS) await getVenueScreenState("venue-1", startMs + 10 * MIN, view);
    vi.mocked(getLiveShowdownState).mockResolvedValue(inactiveLive() as never);
    for (const view of TV_VIEWS) await getVenueScreenState("venue-1", startMs - 10 * MIN, view);
    expect(getVenueScreenCarousel).not.toHaveBeenCalled();
  });

  it("decides idle by the same rules as the selection (one place for precedence, D10)", () => {
    for (const [, input] of venueScreenCases()) {
      for (const view of TV_VIEWS) {
        const probe = venueScreenWillBeIdle({ ...input, view, snatchphraseEnabled: true });
        const real = pick(input, view).mode === "idle";
        // A full carousel is what the probe assumes, so with one the two agree exactly.
        if (input.idle?.carousel?.pickEm) expect(probe, view).toBe(real);
        // And the probe never says "not idle" for a screen that ends up idle.
        if (real) expect(probe).toBe(true);
      }
    }
  });
});
