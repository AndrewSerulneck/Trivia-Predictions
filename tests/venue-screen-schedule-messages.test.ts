// @vitest-environment jsdom
// docs/tv-live-game-polish-plan.md Phase 8: a Live Trivia game scheduled, changed or deleted shows on the TV at once. The
// server here shares its idle answers as the real one's CDN does: 15 s fresh, then served stale once for 15 s more.
import { createElement } from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TV_SCHEDULE_ASK_GAP_MS, TV_SCHEDULE_FRESH_MS } from "@/components/venue-screen/useLiveTriviaTvChannel";
import { VenueScreenClient } from "@/components/venue-screen/VenueScreenClient";
import { TV_VIEW_STORAGE_KEY } from "@/lib/tvApp";
import type { VenueScreenState } from "@/lib/venueScreen";
import { debugCarousel } from "@/lib/venueScreenCarouselShared";

type Listener = { name: string; event: string; hear: (message: unknown) => void; status: (status: string) => void };
const realtime = vi.hoisted(() => ({ open: [] as Listener[], throws: false }));
vi.mock("@/lib/supabase", () => ({
  supabase: {
    channel: (name: string) => {
      const entry = { name, event: "", hear: () => undefined, status: () => undefined } as Listener;
      const channel = {
        entry,
        on: (_type: string, { event }: { event: string }, hear: Listener["hear"]) => {
          Object.assign(entry, { event, hear });
          return channel;
        },
        subscribe: (status: Listener["status"]) => {
          if (realtime.throws) throw new Error("no websocket");
          entry.status = status;
          realtime.open.push(entry);
          return channel;
        },
      };
      return channel;
    },
    removeChannel: async ({ entry }: { entry: Listener }) => {
      realtime.open = realtime.open.filter((open) => open !== entry);
    },
  },
}));
vi.mock("@/components/venue-screen/CategoryBlitzScreen", () => ({ CategoryBlitzScreen: () => "blitz round" }));

const START = Date.parse("2027-01-08T01:00:00.000Z");
const TRIP = 50;
const DAY = 24 * 60 * 60_000;
const venue = { id: "venue-1", name: "Hightop Pub" };
const TV_UA = "Mozilla/5.0 (Linux; Android 9; AFTMM) AppleWebKit/537.36 Silk/130.0 Safari/537.36 HightopChallengeTV/1.2.0";

let game: string | null = null;
let blitz = false;
let asked: string[] = [];
let shared = new Map<string, { body: string; atMs: number }>();

const answer = (view: string | null): VenueScreenState => {
  if (blitz) {
    return {
      ok: true, mode: "category-blitz", venue, liveTrivia: null, idle: null, updatedAt: Date.now(),
      categoryBlitz: { phase: "round", roundId: "r1", letter: "M", categories: ["Movies"], secondsRemaining: 90, leaderboard: null },
    } as unknown as VenueScreenState;
  }
  const onLiveTrivia = view === "live-trivia" ? (game ? { heldSlide: "next" as const } : { emptyChannel: { view: "live-trivia" as const } }) : {};
  return {
    ok: true, mode: "idle", venue, liveTrivia: null, categoryBlitz: null, updatedAt: Date.now(),
    idle: {
      nextLiveTrivia: game ? { startsAt: game, title: "Live Trivia", firstRoundCategory: null, recurringDays: [] } : null,
      sponsorSlots: [],
      ...debugCarousel("sunday", START),
      ...onLiveTrivia,
    },
  } as VenueScreenState;
};

const params = (url: string) => new URL(url, "http://tv").searchParams;
const fresh = () => asked.filter((url) => params(url).get("fresh") === "1");
/** The newest screen: a picked one fades in over the old. */
const slide = () => screen.getAllByTestId("tv-carousel").at(-1)?.getAttribute("data-slide");
const dots = () => document.querySelectorAll('[data-testid="tv-carousel-dots"] i').length;
const advance = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};
const channel = () => realtime.open.filter((open) => open.name === `live-trivia-session:${venue.id}`);
const send = async (payload: unknown = { scheduleId: "s1" }) => {
  await act(async () => channel().forEach((open) => open.hear({ payload })));
};
const status = async (value: string) => {
  await act(async () => channel().forEach((open) => open.status(value)));
};
const mount = async (props: Partial<Parameters<typeof VenueScreenClient>[0]> = {}) => {
  render(createElement(VenueScreenClient, { venueId: venue.id, initialState: answer(null), intro: false, ...props }));
  await advance(0);
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
  Object.assign(realtime, { open: [], throws: false });
  game = null;
  blitz = false;
  asked = [];
  shared = new Map();
  window.localStorage.clear();
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
  window.matchMedia ??= ((query: string) => ({
    matches: false, media: query,
    addEventListener: () => undefined, removeEventListener: () => undefined,
    addListener: () => undefined, removeListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
  vi.stubGlobal("fetch", async (url: string) => {
    asked.push(url);
    await new Promise((resolve) => setTimeout(resolve, TRIP));
    const make = () => ({ body: JSON.stringify(answer(params(url).get("view"))), atMs: Date.now() });
    if (blitz || params(url).get("fresh") === "1") return new Response(make().body, { status: 200 });
    const kept = shared.get(url);
    const age = kept ? Date.now() - kept.atMs : Infinity;
    if (!kept || age >= 30_000) shared.set(url, make());
    const { body } = kept && age < 30_000 ? kept : shared.get(url)!;
    if (kept && age >= 15_000 && age < 30_000) shared.set(url, make());
    return new Response(body, { status: 200 });
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const NEXT_WEEK = new Date(START + 6 * DAY).toISOString();

describe("a message", () => {
  it("leads to one request that skips the shared answer, and the game's slide is up within a second", async () => {
    await mount();
    await advance(1_000);
    expect(slide()).toBe("pick-em");
    game = NEXT_WEEK;
    await send();
    await advance(1_000);
    expect(slide()).toBe("next");
    expect(fresh()).toHaveLength(1);
    expect(asked).toHaveLength(1);
  });

  it("is never read: only the server says what is on", async () => {
    await mount();
    await send({ startsAt: NEXT_WEEK, title: "Fake Night", mode: "live-trivia" });
    await advance(1_000);
    expect(slide()).toBe("pick-em");
    expect(document.body.textContent).not.toContain("Fake Night");
  });

  it("a burst leads to one request at once and one when 5 s are up, so its last change isn't missed", async () => {
    await mount();
    for (let i = 0; i < 20; i += 1) {
      await send();
      await advance(100);
    }
    expect(fresh()).toHaveLength(1);
    game = NEXT_WEEK;
    await send();
    await advance(TV_SCHEDULE_ASK_GAP_MS - 2_000 + 2 * TRIP);
    expect(fresh()).toHaveLength(2);
    expect(slide()).toBe("next");
    await advance(10_000);
    expect(fresh()).toHaveLength(2);
  });

  it("a flood never makes the TV ask more than once every 5 s", async () => {
    await mount();
    for (let i = 0; i < 600; i += 1) {
      await send();
      await advance(100);
    }
    expect(fresh().length).toBeLessThanOrEqual(60_000 / TV_SCHEDULE_ASK_GAP_MS + 1);
  });

  it("during a request asks again when that one is back: its answer may be from before", async () => {
    await mount();
    await advance(20_000);
    expect(asked).toHaveLength(1);
    await send();
    expect(asked).toHaveLength(1);
    await advance(TRIP + 1);
    expect(asked).toHaveLength(2);
    expect(fresh()).toHaveLength(1);
  });

  it("the old shared answer never takes the new game back", async () => {
    await mount();
    await advance(20_100);
    const old = { body: JSON.stringify(answer(null)), atMs: Date.now() };
    game = NEXT_WEEK;
    await send();
    await advance(500);
    expect(slide()).toBe("next");
    // Past the 45 s, a slow cache still has the answer from before the game.
    await advance(TV_SCHEDULE_FRESH_MS);
    const url = asked.find((one) => !params(one).has("fresh"))!;
    shared.set(url, { ...old, atMs: Date.now() });
    const before = asked.length;
    await advance(15_000);
    expect(asked.slice(before)).toEqual([url]);
    expect(dots()).toBe(5);
    // And the TV carries on asking.
    await advance(40_500);
    expect(asked.length).toBe(before + 3);
    expect(dots()).toBe(5);
  });

  it("the shared answer is used again 45 s later", async () => {
    await mount();
    await send();
    await advance(TV_SCHEDULE_FRESH_MS + 20_000);
    expect(params(asked.at(-1)!).get("fresh")).toBeNull();
    expect(fresh()).toHaveLength(3);
  });
});

describe("the slide on Auto", () => {
  it("stays for its 15 s, and the rotation carries on from it", async () => {
    await mount();
    await advance(16_000);
    expect(slide()).toBe("all-time");
    game = NEXT_WEEK;
    await send();
    await advance(200);
    expect(slide()).toBe("next");
    await advance(13_500);
    expect(slide()).toBe("next");
    await advance(2_000);
    expect(slide()).toBe("pick-em");
  });

  it("comes up again when the game moves, and goes at once when it is deleted", async () => {
    game = NEXT_WEEK;
    await mount();
    await advance(16_000);
    expect(slide()).toBe("pick-em");
    game = new Date(START + 2 * DAY).toISOString();
    await send();
    await advance(200);
    expect(slide()).toBe("next");
    await advance(6_000);
    game = null;
    await send();
    await advance(200);
    expect(slide()).toBe("pick-em");
  });

  it("doesn't come up for a poll that says the same", async () => {
    game = NEXT_WEEK;
    await mount();
    await advance(31_000);
    expect(slide()).toBe("all-time");
    await send();
    await advance(200);
    expect(slide()).toBe("all-time");
  });

  it("never interrupts a game", async () => {
    blitz = true;
    await mount();
    game = NEXT_WEEK;
    await send();
    await advance(1_000);
    expect(screen.queryByTestId("tv-carousel")).toBeNull();
    expect(document.body.textContent).toContain("blitz round");
  });
});

it("the Live Trivia channel goes from nothing scheduled to the game, and back", async () => {
  Object.defineProperty(window.navigator, "userAgent", { configurable: true, get: () => TV_UA });
  window.localStorage.setItem(TV_VIEW_STORAGE_KEY, "live-trivia");
  await mount();
  await advance(1_000);
  expect(slide()).toBe("empty:live-trivia");
  game = NEXT_WEEK;
  await send();
  await advance(500);
  expect(slide()).toBe("next");
  game = null;
  await advance(5_000);
  await send();
  await advance(500);
  expect(slide()).toBe("empty:live-trivia");
});

describe("the connection", () => {
  it("one listener on the venue's channel, closed with the screen", async () => {
    await mount();
    expect(realtime.open.map(({ name, event }) => [name, event])).toEqual([["live-trivia-session:venue-1", "schedule_updated"]]);
    await advance(60_000);
    expect(realtime.open).toHaveLength(1);
    cleanup();
    expect(realtime.open).toHaveLength(0);
  });

  it.each([{ thumbnail: true }, { debugMode: "carousel" as const }, { poll: false }])("none with %o", async (props) => {
    await mount(props);
    expect(realtime.open).toHaveLength(0);
  });

  it("asks once when it comes back, and not when it first opens", async () => {
    await mount();
    await status("SUBSCRIBED");
    await advance(1_000);
    expect(asked).toHaveLength(0);
    await status("CHANNEL_ERROR");
    await status("TIMED_OUT");
    await advance(1_000);
    expect(asked).toHaveLength(0);
    await status("SUBSCRIBED");
    await advance(1_000);
    expect(fresh()).toHaveLength(1);
  });

  it("a TV that can't listen keeps its 20 s poll", async () => {
    realtime.throws = true;
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await mount();
    game = NEXT_WEEK;
    await advance(21_000);
    expect(asked).toHaveLength(1);
    expect(dots()).toBe(5);
  });
});
