// The channel each TV is set to (docs/tv-channels-plan.md Phase 3: C1, C2, C13; docs/tv-remote-control-plan.md D1, D10,
// D11, D18). Auto is pinned to the pre-Phase-4 output byte for byte; every other channel stays put over the same fixtures.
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
vi.mock("@/lib/crowdSourced/server/tv", () => ({ readCrowdSourcedTv: vi.fn() }));
vi.mock("@/lib/snatchphrase", () => ({ peekSnatchphrase: vi.fn(async () => ({ snapshot: null })), serverNowMs: () => 0 }));
vi.mock("@/lib/snatchphrasePublic", () => ({ toPublicState: () => ({ live: false }) }));
vi.mock("@/lib/venues", () => ({ getVenueById: vi.fn() }));
vi.mock("@/lib/venueScreenCarousel", async () => ({
  ...(await vi.importActual<typeof import("@/lib/venueScreenCarouselShared")>("@/lib/venueScreenCarouselShared")),
  getVenueScreenCarousel: vi.fn(),
}));

import { peekCategoryBlitz } from "@/lib/categoryBlitz";
import { readCrowdSourcedTv } from "@/lib/crowdSourced/server/tv";
import type { CrowdSourcedTv, CrowdSourcedTvGame } from "@/lib/crowdSourced/tv";
import { getLiveShowdownState } from "@/lib/liveShowdownEngine";
import { peekSnatchphrase } from "@/lib/snatchphrase";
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

/** The same input at a bar where Crowd Sourced can be played. */
const openHere = (input: VenueScreenSelectionInput): VenueScreenSelectionInput => ({
  ...input,
  idle: { ...input.idle, carousel: { ...(input.idle?.carousel ?? EMPTY_CAROUSEL), crowdSourced: true } },
});

const night: CrowdSourcedTv = {
  kind: "night", nightId: "n1", phase: "playing", startsAt: 0, deadlineAt: null, round: 1, teams: [], result: null, serverNowMs: 0,
};
/** A pick-up game, from the `?mode=` fixtures. */
const crowdGame = (scene: "crowd-sourced" | "crowd-sourced-lobby" | "crowd-sourced-winner"): CrowdSourcedTvGame => {
  const from = selectVenueScreenState({ venue, liveTrivia: inactiveLive(null), categoryBlitz: noBlitz, updatedAt: 0 });
  const state = applyVenueScreenDebugMode(from, scene, 0);
  if (state.mode !== "crowd-sourced" || state.crowdSourced.kind !== "game") throw new Error("fixture");
  return state.crowdSourced;
};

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

describe("a set channel stays put (C2, D11, D18)", () => {
  // Columns: live-trivia, crowd-sourced, pickem, leaderboard, prizes, category-blitz, snatchphrase.
  type Row = [string, string, string, string, string, string, string];
  const slides = ["held:crowd-sourced", "held:pick-em", "held:all-time", "held:prizes"] as const;
  const waiting = ["wait:category-blitz", "wait:snatchphrase"] as const;
  const table: Record<string, Row> = {
    "idle, nothing scheduled, empty carousel": ["idle", "held:crowd-sourced", "idle", "idle", "idle", ...waiting],
    "idle, game in 3 h, full carousel": ["held:next", ...slides, ...waiting],
    "pre-game 59 min": ["pregame", ...slides, ...waiting],
    "pre-game 30 min": ["pregame", ...slides, ...waiting],
    "pre-game exactly 15 min": ["pregame", ...slides, ...waiting],
    "pre-game 10 min": ["pregame", ...slides, ...waiting],
    "pre-game 30 min + Category Blitz round": ["pregame", ...slides, "category-blitz", "wait:snatchphrase"],
    "pre-game 10 min + Category Blitz round": ["pregame", ...slides, "category-blitz", "wait:snatchphrase"],
    "pre-game 30 min + Snatchphrase": ["pregame", ...slides, "wait:category-blitz", "snatchphrase"],
    "Live Trivia question": ["live-trivia", ...slides, ...waiting],
    "Live Trivia reveal": ["live-trivia", ...slides, ...waiting],
    "Live Trivia round break": ["live-trivia", ...slides, ...waiting],
    "Live Trivia final standings": ["live-trivia", ...slides, ...waiting],
    // No game scheduled: the Live Trivia channel has nothing to show, so Auto (which shows the round in play).
    "Category Blitz round, no game": ["category-blitz", ...slides, "category-blitz", "wait:snatchphrase"],
    "Category Blitz results": ["held:next", ...slides, "category-blitz", "wait:snatchphrase"],
    // Switched off (D44): the Category Blitz channel falls back to Auto, which shows idle.
    "Category Blitz switched off": ["held:next", ...slides, "idle", "wait:snatchphrase"],
    "Snatchphrase, game in 3 h": ["held:next", ...slides, "wait:category-blitz", "snatchphrase"],
    "Category Blitz + Snatchphrase": ["held:next", ...slides, "category-blitz", "snatchphrase"],
    "Squares (reserved on)": ["held:next", ...slides, ...waiting],
    // The start time passed but the engine hasn't gone live: no game ahead, so the Live Trivia channel is Auto.
    "game started, not active yet": ["idle", ...slides, ...waiting],
  };
  const views: TvView[] = ["live-trivia", "crowd-sourced", "pickem", "leaderboard", "prizes", "category-blitz", "snatchphrase"];

  it("covers every fixture and every channel but Auto", () => {
    expect(Object.keys(table).sort()).toEqual(venueScreenCases().map(([name]) => name).sort());
    expect(["auto", ...views]).toEqual([...TV_VIEWS]);
  });

  it.each(venueScreenCases())("%s", (name, input) => {
    expect(views.map((view) => shortOf(pick(openHere(input), view)))).toEqual(table[name]);
  });

  it("matches what Auto shows whenever it falls back", () => {
    for (const [name, input] of venueScreenCases()) {
      views.forEach((view, column) => {
        const short = table[name][column];
        if (short.startsWith("held:") || short.startsWith("wait:") || short === view) return; // its own screen
        if (view === "live-trivia" && short === "pregame") return; // its own hour, not a fallback
        const open = openHere(input);
        expect(withoutUpcoming(pick(open, view)), `${name} / ${view}`).toEqual(withoutUpcoming(selectVenueScreenState(open)));
      });
    }
  });

  it("a game night in play shows on Auto and Crowd Sourced only (C13)", () => {
    for (const [name, input] of venueScreenCases()) {
      const withNight = { ...openHere(input), crowdSourced: night };
      expect(pick(withNight, "auto").mode, name).toBe("crowd-sourced");
      views.forEach((view, column) => {
        const short = table[name][column];
        const fallsBack = short === "idle" || (short === "category-blitz" && view !== "category-blitz");
        const expected = view === "crowd-sourced" || fallsBack ? "crowd-sourced" : short;
        expect(shortOf(pick(withNight, view)), `${name} / ${view}`).toBe(expected);
      });
    }
  });

  it.each(["crowd-sourced", "crowd-sourced-lobby", "crowd-sourced-winner"] as const)(
    "the Crowd Sourced channel shows %s whatever else is on",
    (scene) => {
      for (const [name, input] of venueScreenCases()) {
        const crowdSourced = crowdGame(scene);
        const state = pick({ ...openHere(input), crowdSourced }, "crowd-sourced");
        expect(state.mode === "crowd-sourced" && state.crowdSourced, name).toEqual(crowdSourced);
      }
    },
  );

  it("where Crowd Sourced isn't open, its channel is Auto (D11)", () => {
    for (const [name, input] of venueScreenCases()) {
      const closed = {
        ...input,
        idle: { ...input.idle, carousel: { ...(input.idle?.carousel ?? EMPTY_CAROUSEL), crowdSourced: false } },
      };
      expect(withoutUpcoming(pick(closed, "crowd-sourced")), name).toEqual(withoutUpcoming(selectVenueScreenState(closed)));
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

describe("through a whole Live Trivia game (C2)", () => {
  const input = (nowMs: number, view: TvView, live = inactiveLive()): VenueScreenSelectionInput =>
    openHere({
      venue,
      view,
      liveTrivia: live,
      categoryBlitz: noBlitz,
      idle: { carousel: fullCarousel(nowMs) },
      snatchphraseEnabled: true,
      categoryBlitzEnabled: true,
      reservedGamesEnabled: false,
      updatedAt: nowMs,
    });
  const edge = startMs - LIVE_TRIVIA_PREGAME_PRIORITY_MS;

  it.each(["crowd-sourced", "pickem", "leaderboard", "prizes", "category-blitz", "snatchphrase"] as const)(
    "%s never changes",
    (view) => {
      const before = shortOf(selectVenueScreenState(input(startMs - 180 * MIN, view)));
      const during = [
        input(edge - 1_000, view),
        input(edge, view),
        input(startMs - 1_000, view),
        input(startMs + 10 * MIN, view, activeLive()),
        input(startMs + 120 * MIN, view, activeLive({ isFinalResultsWindow: true })),
      ];
      expect(during.map((each) => shortOf(selectVenueScreenState(each)))).toEqual(during.map(() => before));
    },
  );

  it("the Live Trivia channel keeps the whole pre-game hour, the game and its final standings", () => {
    const hourEdge = startMs - LIVE_TRIVIA_PREGAME_LEAD_MS;
    expect(shortOf(selectVenueScreenState(input(hourEdge - 1_000, "live-trivia")))).toBe("held:next");
    expect(selectVenueScreenState(input(hourEdge, "live-trivia")).mode).toBe("live-trivia-pregame");
    expect(selectVenueScreenState(input(edge, "live-trivia"))).toEqual(selectVenueScreenState(input(edge, "auto")));
    const final = activeLive({ isFinalResultsWindow: true });
    const after = startMs + 120 * MIN;
    expect(selectVenueScreenState(input(after, "live-trivia", final))).toEqual(selectVenueScreenState(input(after, "auto", final)));
  });

  it("Auto still switches (C3)", () => {
    expect(selectVenueScreenState(input(edge, "auto")).mode).toBe("live-trivia-pregame");
    expect(selectVenueScreenState(input(startMs + 10 * MIN, "auto", activeLive())).mode).toBe("live-trivia");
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
    ["crowd-sourced", "crowd-sourced"],
    ["catchphrase", "snatchphrase"], // a TV's saved pick from before the 2026-12 rename (CR1.1; removed in Phase R)
    [" CatchPhrase ", "snatchphrase"],
  ])("%j → %s", (raw, expected) => {
    expect(parseTvView(raw)).toBe(expected);
  });

  it("lists the menu's screens in order, Auto first (D3, D12)", () => {
    expect(TV_VIEWS).toEqual([
      "auto",
      "live-trivia",
      "crowd-sourced",
      "pickem",
      "leaderboard",
      "prizes",
      "category-blitz",
      "snatchphrase",
    ]);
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

  it("polls like idle, with no wake-up for a pre-game it never shows (C2)", () => {
    for (const leadMs of [180 * MIN, LIVE_TRIVIA_PREGAME_LEAD_MS + 5_000, LIVE_TRIVIA_PREGAME_PRIORITY_MS + 5_000]) {
      const waiting = pick(
        { venue, liveTrivia: inactiveLive(), categoryBlitz: noBlitz, updatedAt: startMs - leadMs },
        "category-blitz",
      );
      expect(getVenueScreenPollIntervalMs(waiting)).toBe(20_000);
    }
  });

  it("only Auto and the Live Trivia channel wake for the pre-game hour", () => {
    const nearHour = startMs - LIVE_TRIVIA_PREGAME_LEAD_MS - 3_000;
    const at = (view: TvView, updatedAt: number) =>
      getVenueScreenPollIntervalMs(
        pick(
          openHere({ venue, liveTrivia: inactiveLive(), categoryBlitz: noBlitz, idle: { carousel: fullCarousel(updatedAt) }, updatedAt }),
          view,
        ),
      );
    expect(at("auto", nearHour)).toBe(3_000);
    expect(at("live-trivia", nearHour)).toBe(3_000);
    for (const view of ["crowd-sourced", "pickem", "leaderboard", "prizes"] as const) expect(at(view, nearHour)).toBe(20_000);
    expect(at("auto", far)).toBe(20_000);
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
    vi.mocked(readCrowdSourcedTv).mockReset().mockResolvedValue({ tv: null, openHere: true });
    vi.mocked(peekSnatchphrase).mockClear();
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

  // A venue of its own per test: slide data read under Live Trivia is shared for 15 s per venue.
  const during = [
    ["a live game", () => activeLive(), startMs + 10 * MIN],
    ["the last 15 minutes", () => inactiveLive(), startMs - 10 * MIN],
  ] as const;

  it.each(during)("during %s, only a channel holding a slide reads the slide data", async (label, live, nowMs) => {
    vi.mocked(getLiveShowdownState).mockResolvedValue(live() as never);
    for (const view of TV_VIEWS) {
      vi.mocked(getVenueScreenCarousel).mockClear();
      await getVenueScreenState(`slides-${label}-${view}`, nowMs, view);
      const holds = ["crowd-sourced", "pickem", "leaderboard", "prizes"].includes(view);
      expect(getVenueScreenCarousel, view).toHaveBeenCalledTimes(holds ? 1 : 0);
    }
  });

  it.each(during)("during %s, only the Crowd Sourced channel reads Crowd Sourced", async (label, live, nowMs) => {
    vi.mocked(getLiveShowdownState).mockResolvedValue(live() as never);
    for (const view of TV_VIEWS) {
      vi.mocked(readCrowdSourcedTv).mockClear();
      await getVenueScreenState(`crowd-${label}-${view}`, nowMs, view);
      expect(readCrowdSourcedTv, view).toHaveBeenCalledTimes(view === "crowd-sourced" ? 1 : 0);
    }
  });

  it.each(during)("during %s, only the Snatchphrase channel reads Snatchphrase", async (label, live, nowMs) => {
    vi.stubEnv("NEXT_PUBLIC_SNATCHPHRASE_ENABLED", "true");
    vi.mocked(getLiveShowdownState).mockResolvedValue(live() as never);
    for (const view of TV_VIEWS) {
      vi.mocked(peekSnatchphrase).mockClear();
      await getVenueScreenState(`snatch-${label}-${view}`, nowMs, view);
      expect(peekSnatchphrase, view).toHaveBeenCalledTimes(view === "snatchphrase" ? 1 : 0);
    }
  });

  it("the Crowd Sourced channel shows a game under Live Trivia, and its slide with nobody playing", async () => {
    vi.mocked(getLiveShowdownState).mockResolvedValue(activeLive() as never);
    vi.mocked(readCrowdSourcedTv).mockResolvedValue({ tv: crowdGame("crowd-sourced"), openHere: true });
    expect((await getVenueScreenState("cs-1", startMs + 10 * MIN, "crowd-sourced"))?.mode).toBe("crowd-sourced");
    vi.mocked(readCrowdSourcedTv).mockResolvedValue({ tv: null, openHere: true });
    const nobody = await getVenueScreenState("cs-1", startMs + 10 * MIN, "crowd-sourced");
    expect(nobody && shortOf(nobody)).toBe("held:crowd-sourced");
  });

  it("where Crowd Sourced isn't open, its channel is Auto and reads no slide data under Live Trivia", async () => {
    vi.mocked(getLiveShowdownState).mockResolvedValue(activeLive() as never);
    vi.mocked(readCrowdSourcedTv).mockResolvedValue({ tv: null, openHere: false });
    expect((await getVenueScreenState("cs-2", startMs + 10 * MIN, "crowd-sourced"))?.mode).toBe("live-trivia");
    expect(getVenueScreenCarousel).not.toHaveBeenCalled();
  });

  it("a failed Crowd Sourced read fails the request on its own channel, so the TV keeps its screen; never on another", async () => {
    vi.mocked(readCrowdSourcedTv).mockRejectedValue(new Error("down"));
    await expect(getVenueScreenState("cs-3", far, "crowd-sourced")).rejects.toThrow("down");
    expect((await getVenueScreenState("cs-3", far, "leaderboard"))?.mode).toBe("idle");
  });

  it("only Auto's `keep=night` reads a night under Live Trivia (C13)", async () => {
    vi.mocked(getLiveShowdownState).mockResolvedValue(activeLive() as never);
    vi.mocked(readCrowdSourcedTv).mockResolvedValue({ tv: night, openHere: true });
    expect((await getVenueScreenState("cs-4", startMs + 10 * MIN, "leaderboard", true))?.mode).toBe("idle");
    expect(readCrowdSourcedTv).not.toHaveBeenCalled();
    expect((await getVenueScreenState("cs-4", startMs + 10 * MIN, "auto", true))?.mode).toBe("crowd-sourced");
    expect((await getVenueScreenState("cs-4", startMs + 10 * MIN, "crowd-sourced"))?.mode).toBe("crowd-sourced");
  });

  it("a channel with nothing to show, polling at Live Trivia's pace, reads the slide data once per 15 s", async () => {
    vi.mocked(getLiveShowdownState).mockResolvedValue(activeLive() as never);
    vi.mocked(getVenueScreenCarousel).mockResolvedValue(EMPTY_CAROUSEL);
    const from = startMs + 10 * MIN;
    for (let s = 0; s < 15; s += 1) {
      expect((await getVenueScreenState("empty-1", from + s * 1_000, "pickem"))?.mode).toBe("live-trivia");
    }
    expect(getVenueScreenCarousel).toHaveBeenCalledTimes(1);
    await getVenueScreenState("empty-1", from + 15_000, "pickem");
    expect(getVenueScreenCarousel).toHaveBeenCalledTimes(2);
  });

  it("decides idle by the same rules as the selection (one place for precedence, D10)", () => {
    for (const [, input] of venueScreenCases()) {
      for (const view of TV_VIEWS) {
        const open = openHere(input);
        const probe = venueScreenWillBeIdle({ ...open, view, snatchphraseEnabled: true });
        const real = pick(open, view).mode === "idle";
        // A full carousel is what the probe assumes, so with one the two agree exactly.
        if (input.idle?.carousel?.pickEm) expect(probe, view).toBe(real);
        // And the probe never says "not idle" for a screen that ends up idle.
        if (real) expect(probe).toBe(true);
      }
    }
  });
});
