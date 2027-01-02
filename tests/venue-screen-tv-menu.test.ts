// @vitest-environment jsdom
// docs/tv-remote-control-plan.md Phase 5: the TV's screen menu, driven with the keys a remote sends.
import { createElement } from "react";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VenueScreenClient } from "@/components/venue-screen/VenueScreenClient";
import {
  moveTvMenuFocus,
  TV_MENU_CHANGE_VENUE,
  TV_MENU_HINT_MS,
  TV_MENU_IDLE_MS,
  TV_PERF_UP_WINDOW_MS,
  useTvMenu,
} from "@/components/venue-screen/useTvMenu";
import { TV_VIEW_STORAGE_KEY } from "@/lib/tvApp";
import { TV_VIEWS, type TvView } from "@/lib/tvView";
import type { VenueScreenState } from "@/lib/venueScreen";
import { GO_LIVE_PANEL_MOUNT_MS } from "@/lib/venueScreenTiming";
import { tvMenuKeys } from "./helpers/tvMenuKeys";

// A live game's panel needs a whole round; only whether the takeover mounts matters here.
vi.mock("@/components/venue-screen/CategoryBlitzScreen", () => ({ CategoryBlitzScreen: () => "blitz round" }));
vi.mock("@/components/venue-screen/TvGoLiveTakeover", () => ({ TvGoLiveTakeover: () => "takeover" }));

const BROWSER_UA = "Mozilla/5.0 (Linux; Android 9; AFTMM) AppleWebKit/537.36 Silk/130.0 Safari/537.36";
const tvUa = (version: string) => `${BROWSER_UA} HightopChallengeTV/${version}`;

const idle = (heldSlide?: "pick-em"): VenueScreenState => ({
  ok: true,
  mode: "idle",
  venue: { id: "venue-1", name: "Hightop Pub" },
  liveTrivia: null,
  categoryBlitz: null,
  idle: {
    nextLiveTrivia: null,
    sponsorSlots: [],
    pickEm: null,
    allTimeLeaderboard: null,
    prizes: null,
    ...(heldSlide ? { heldSlide } : {}),
  },
  updatedAt: 0,
});

const waiting: VenueScreenState = {
  ok: true,
  mode: "waiting",
  venue: { id: "venue-1", name: "Hightop Pub" },
  liveTrivia: null,
  categoryBlitz: null,
  idle: null,
  waiting: { game: "category-blitz" },
  updatedAt: 0,
};

const live = {
  ok: true,
  mode: "category-blitz",
  venue: { id: "venue-1", name: "Hightop Pub" },
  liveTrivia: null,
  idle: null,
  categoryBlitz: { phase: "round", roundId: "r1", endsAt: new Date(0).toISOString(), secondsRemaining: 30 },
  updatedAt: 1,
} as unknown as VenueScreenState;

let urls: string[] = [];
let reply: (url: string) => VenueScreenState = () => idle();

const setUserAgent = (userAgent: string) =>
  Object.defineProperty(window.navigator, "userAgent", { configurable: true, get: () => userAgent });

const advance = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};

const press = async (key: string, init: KeyboardEventInit = {}) => {
  await act(async () => {
    fireEvent.keyDown(window, { key, ...init });
    await vi.advanceTimersByTimeAsync(0);
  });
};

const mount = async (props: { poll?: boolean } = {}) => {
  render(createElement(VenueScreenClient, { venueId: "venue-1", initialState: idle(), intro: false, ...props }));
  await advance(0);
};

/** What a shell does: ask the page's hook. */
const ask = async (button: "back" | "menu"): Promise<boolean | undefined> => {
  let answer: boolean | undefined;
  await act(async () => {
    answer = (window as unknown as { HightopTvRemote?: Record<string, () => boolean> }).HightopTvRemote?.[button]();
    await vi.advanceTimersByTimeAsync(0);
  });
  return answer;
};

const menu = () => screen.queryByTestId("tv-menu");
const focused = () => menu()?.querySelector('[data-focused="true"]')?.textContent;
const checked = () => menu()?.querySelector('[aria-checked="true"]')?.textContent;
const views = () => urls.map((url) => new URL(url, "http://tv").searchParams.get("view"));

beforeEach(() => {
  vi.useFakeTimers();
  urls = [];
  reply = () => idle();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/venue/venue-1/screen");
  setUserAgent(tvUa("1.1.0"));
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      urls.push(url);
      return new Response(JSON.stringify(reply(url)), { status: 200 });
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("opening and closing", () => {
  it.each(["Enter", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"])("%s opens the menu on the TV's screen", async (key) => {
    await mount();
    expect(menu()).toBeNull();
    await press(key);
    expect(focused()).toContain("Auto");
    expect(checked()).toContain("Auto");
  });

  it("☰ opens and closes it, and Back closes it", async () => {
    await mount();
    expect(await ask("menu")).toBe(true);
    expect(menu()).not.toBeNull();
    expect(await ask("menu")).toBe(true);
    expect(menu()).toBeNull();
    await press("Enter");
    expect(await ask("back")).toBe(true);
    expect(menu()).toBeNull();
    // Nothing to close: the shell does its own Back (leaves the app).
    expect(await ask("back")).toBe(false);
  });

  it("closes by itself after 20 s untouched, and a press starts the 20 s again", async () => {
    await mount();
    await press("Enter");
    await advance(TV_MENU_IDLE_MS - 1_000);
    await press("ArrowRight");
    await advance(TV_MENU_IDLE_MS - 1_000);
    expect(menu()).not.toBeNull();
    await advance(1_000);
    expect(menu()).toBeNull();
  });

  it("a held OK opens it once and picks nothing", async () => {
    await mount();
    await press("Enter");
    await press("Enter", { repeat: true });
    expect(menu()).not.toBeNull();
    expect(window.localStorage.getItem(TV_VIEW_STORAGE_KEY)).toBeNull();
  });
});

describe("moving and picking", () => {
  it("arrows move through two rows of four, down to Change venue and Reload, and back up to the same column", async () => {
    await mount();
    await press("Enter");
    expect(menu()?.querySelectorAll('[role="menuitemradio"]')).toHaveLength(8);
    await press("ArrowLeft");
    await press("ArrowUp");
    expect(focused()).toContain("Auto");
    await press("ArrowRight");
    await press("ArrowRight");
    expect(focused()).toContain("Crowd Sourced");
    await press("ArrowDown");
    expect(focused()).toContain("Category Blitz");
    await press("ArrowDown");
    expect(focused()).toBe("Change venue");
    await press("ArrowRight");
    expect(focused()).toBe("Reload");
    await press("ArrowLeft");
    expect(focused()).toBe("Change venue");
    await press("ArrowUp");
    expect(focused()).toContain("Category Blitz");
    await press("ArrowUp");
    expect(focused()).toContain("Crowd Sourced");
    await press("ArrowRight");
    await press("ArrowRight");
    // The end of a row stops: it never jumps to the start of the next.
    expect(focused()).toContain("Pick 'Em");
  });

  it("every channel can be reached from every other, and Up from the buttons lands on the row above them", () => {
    for (const from of TV_VIEWS) {
      for (const to of TV_VIEWS) {
        let at = { focus: TV_VIEWS.indexOf(from), tile: TV_VIEWS.indexOf(from) };
        for (const key of tvMenuKeys(from, to)) at = moveTvMenuFocus(at, key);
        expect(TV_VIEWS[at.focus], `${from} to ${to}`).toBe(to satisfies TvView);
      }
    }
    // Back from Change venue leaves the focus on its button, with the channel on show in the top row.
    expect(moveTvMenuFocus({ focus: TV_MENU_CHANGE_VENUE, tile: TV_VIEWS.indexOf("live-trivia") }, "ArrowUp").focus).toBe(
      TV_VIEWS.indexOf("prizes"),
    );
  });

  it("OK picks: the menu closes, the choice is kept and asked for at once", async () => {
    reply = (url) => (url.includes("view=pickem") ? idle("pick-em") : idle());
    await mount();
    expect(urls).toEqual([]);
    await press("Enter");
    for (const key of tvMenuKeys("auto", "pickem")) await press(key);
    await press("Enter");
    expect(menu()).toBeNull();
    expect(window.localStorage.getItem(TV_VIEW_STORAGE_KEY)).toBe("pickem");
    expect(views()).toEqual(["pickem"]);
    // Every later refresh carries it too.
    await advance(60_000);
    expect(views().length).toBeGreaterThan(1);
    expect(new Set(views())).toEqual(new Set(["pickem"]));
    await press("Enter");
    expect(checked()).toContain("Pick 'Em");
    expect(focused()).toContain("Pick 'Em");
  });

  it("a kept choice is asked for as soon as the display opens", async () => {
    window.localStorage.setItem(TV_VIEW_STORAGE_KEY, "category-blitz");
    await mount();
    expect(views()).toEqual(["category-blitz"]);
  });

  it("a TV left on Auto sends view=auto and makes no extra request", async () => {
    await mount();
    expect(urls).toEqual([]);
    await advance(20_000);
    expect(views()).toEqual(["auto"]);
  });

  it("a game starting plays the 'We're live' takeover", async () => {
    reply = () => live;
    await mount();
    await advance(20_000);
    expect(document.body.textContent).toContain("takeover");
  });

  // docs/tv-live-game-polish-plan.md Phase 3. The takeover here never says it's done: the screen doesn't wait on it.
  it("the game's own panel mounts only as the takeover fades, and comes even if the takeover never ends", async () => {
    reply = () => live;
    await mount();
    await advance(20_000);
    expect(document.body.textContent).toContain("Category Blitz");
    await advance(GO_LIVE_PANEL_MOUNT_MS - 100);
    expect(document.body.textContent).not.toContain("blitz round");
    await advance(100);
    expect(document.body.textContent).toContain("blitz round");
    // Later polls leave it in place.
    await advance(5_000);
    expect(document.body.textContent).toContain("blitz round");
  });

  it("picking a screen that is already live doesn't", async () => {
    reply = () => live;
    await mount();
    await press("Enter");
    for (const key of tvMenuKeys("auto", "category-blitz")) await press(key);
    await press("Enter");
    expect(views()).toEqual(["category-blitz"]);
    expect(document.body.textContent).not.toContain("takeover");
    expect(document.body.textContent).toContain("blitz round");
  });

  // Phase 7: Change venue opens its panel on the display (tests/venue-screen-tv-change-venue.test.ts), never the
  // Connect screen's "forget this venue" route.
  it("Change venue opens its panel and Reload reloads", async () => {
    await mount();
    const replace = vi.fn();
    const reload = vi.fn();
    vi.stubGlobal("location", { search: "", href: "https://play.hightopchallenge.com/venue/v1/screen", replace, reload });
    await press("Enter");
    await press("ArrowDown");
    await press("ArrowDown");
    await press("Enter");
    expect(screen.getByTestId("tv-change-venue")).not.toBeNull();
    expect(replace).not.toHaveBeenCalled();
    await ask("menu");
    expect(screen.queryByTestId("tv-change-venue")).toBeNull();
    await press("Enter");
    await press("ArrowDown");
    await press("ArrowDown");
    await press("ArrowRight");
    await press("Enter");
    // The intro plays only when the app is opened (D4): Reload reopens the page with `intro=skip`.
    expect(reload).not.toHaveBeenCalled();
    expect(replace).toHaveBeenCalledTimes(1);
    expect(String(replace.mock.calls[0]?.[0])).toContain("intro=skip");
  });
});

describe("the hint", () => {
  it("says to press any button, for 5 s", async () => {
    await mount();
    expect(screen.getByTestId("tv-menu-hint").textContent).toBe("Press any button for the menu");
    expect(screen.getByTestId("tv-menu-hint").querySelector('[data-testid="tv-remote-ring"]')).not.toBeNull();
    await advance(TV_MENU_HINT_MS);
    expect(screen.queryByTestId("tv-menu-hint")).toBeNull();
  });

  it("goes when the menu opens and doesn't come back", async () => {
    await mount();
    await press("Enter");
    expect(screen.queryByTestId("tv-menu-hint")).toBeNull();
    await ask("back");
    expect(screen.queryByTestId("tv-menu-hint")).toBeNull();
  });

  it("starts its 5 s once the logo reveal has ended", async () => {
    const hook = renderHook((introPlaying: boolean) => useTvMenu({ venueId: "venue-1", enabled: true, introPlaying, gamesRef: { current: () => null } }), { initialProps: true });
    await advance(TV_MENU_HINT_MS * 2);
    expect(hook.result.current.showHint).toBe(false);
    hook.rerender(false);
    expect(hook.result.current.showHint).toBe(true);
    await advance(TV_MENU_HINT_MS);
    expect(hook.result.current.showHint).toBe(false);
  });
});

// docs/tv-live-game-polish-plan.md Phase 1: the store apps can't pass `?tvperf=1`.
describe("the perf readout's remote shortcut", () => {
  const readout = () => screen.queryByTestId("tv-perf-readout");
  const ups = async (count: number, gapMs = 0, init: KeyboardEventInit = {}) => {
    for (let i = 0; i < count; i += 1) {
      await press("ArrowUp", init);
      await advance(gapMs);
    }
  };

  beforeEach(() => window.sessionStorage.clear());

  it("five Up presses on the top row show it, and five more hide it; the menu stays where it is", async () => {
    await mount();
    await press("Enter");
    await ups(4);
    expect(readout()).toBeNull();
    await ups(1);
    expect(readout()).not.toBeNull();
    expect(focused()).toContain("Auto");
    await ups(5);
    expect(readout()).toBeNull();
  });

  it("turns off a readout that the address switched on", async () => {
    window.history.replaceState(null, "", "/venue/venue-1/screen?tvperf=1");
    await mount();
    expect(readout()).not.toBeNull();
    await press("Enter");
    await ups(5);
    expect(readout()).toBeNull();
    expect(window.location.search).toBe("");
  });

  it("needs all five within 3 s, on the top row, uninterrupted, and not from a held button", async () => {
    await mount();
    // The press that opens the menu doesn't count.
    await ups(5);
    expect(readout()).toBeNull();
    await advance(TV_PERF_UP_WINDOW_MS);
    // Five, but spread over more than 3 s.
    await ups(5, 800);
    expect(readout()).toBeNull();
    await advance(TV_PERF_UP_WINDOW_MS);
    await ups(4);
    await press("ArrowRight");
    await ups(4);
    expect(readout()).toBeNull();
    await press("ArrowRight");
    await ups(8, 20, { repeat: true });
    expect(readout()).toBeNull();
    // Up from the second row moves to the top row; only presses made there count.
    await press("ArrowDown");
    await ups(5);
    expect(readout()).toBeNull();
    await ups(1);
    expect(readout()).not.toBeNull();
  });
});

describe("only where a remote can drive it", () => {
  it.each([
    ["a 1.0.0 TV app", tvUa("1.0.0")],
    ["a browser (the Display URL in Silk)", BROWSER_UA],
  ])("%s: no menu, no hint, no hooks, no view on the refresh", async (_name, userAgent) => {
    setUserAgent(userAgent);
    window.localStorage.setItem(TV_VIEW_STORAGE_KEY, "pickem");
    await mount();
    await press("Enter");
    await press("Escape");
    await press("m");
    expect(menu()).toBeNull();
    expect(screen.queryByTestId("tv-menu-hint")).toBeNull();
    expect((window as unknown as { HightopTvRemote?: unknown }).HightopTvRemote).toBeUndefined();
    await advance(20_000);
    expect(views()).toEqual([null]);
  });

  it("the Try demo (nothing polls) has no menu", async () => {
    await mount({ poll: false });
    await press("Enter");
    expect(menu()).toBeNull();
  });

  it("?tvtest=1 in development: the keyboard is the remote (M is ☰, Escape is Back)", async () => {
    setUserAgent(BROWSER_UA);
    window.history.replaceState(null, "", "/venue/venue-1/screen?tvtest=1");
    await mount();
    await press("m");
    expect(menu()).not.toBeNull();
    await press("Escape");
    expect(menu()).toBeNull();
    await press("ArrowDown");
    expect(menu()).not.toBeNull();
  });

  it("?tvtest=1 does nothing in a production build", async () => {
    vi.stubEnv("NODE_ENV", "production");
    setUserAgent(BROWSER_UA);
    window.history.replaceState(null, "", "/venue/venue-1/screen?tvtest=1");
    await mount();
    await press("m");
    await press("Enter");
    expect(menu()).toBeNull();
    expect((window as unknown as { HightopTvRemote?: unknown }).HightopTvRemote).toBeUndefined();
  });
});
