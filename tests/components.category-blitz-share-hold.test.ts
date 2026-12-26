// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement, useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { DIE_ARRIVAL_TO_BADGE_MAX_MS } from "@/lib/categoryBlitzLetterDie";
import type { CategoryBlitzRound, CategoryBlitzRoundResults } from "@/types";

// docs/instagram-growth-plan.md A-CR.2 (F6): the finish screen of a scheduled game is replaced after 3 minutes. While
// its share sheet is open it stays, whatever the game does, or the player's selfie goes with it.

type Phase = "idle" | "answering" | "reveal" | "complete";
type GameState = {
  phase: Phase;
  sessionId: string | null;
  round: CategoryBlitzRound | null;
  results: CategoryBlitzRoundResults | null;
  error: string | null;
};
const game = vi.hoisted(() => ({ current: null as GameState | null }));
const triggerAnimation = vi.hoisted(() => vi.fn());
const markRevealDone = vi.hoisted(() => vi.fn());
const sheetMounts = vi.hoisted(() => ({ count: 0 }));

vi.mock("@/lib/categoryBlitzRealtime", () => ({
  useCategoryBlitzSession: () => ({
    phase: game.current?.phase ?? "idle",
    session: game.current?.sessionId
      ? { id: game.current.sessionId, status: "active", sessionType: "scheduled", source: "auto", scheduledEndAt: null, testMode: false, playerCount: 3 }
      : null,
    round: game.current?.round ?? null,
    results: game.current?.results ?? null,
    timeRemaining: 170,
    nextRoundStartsIn: null,
    scheduleWindowEndAt: null,
    serverClockOffsetMs: 0,
    lobbyCountdown: null,
    hasLoaded: true,
    error: game.current?.error ?? null,
    errorEscalated: false,
    retry: () => undefined,
    markRevealDone,
    markResultsRevealDone: () => undefined,
    dismissComplete: () => undefined,
  }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/venue/v1/category-blitz",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/storage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/storage")>()),
  getVenueId: () => "venue-1",
  getUserId: () => "user-1",
  getUsername: () => "Tester",
}));
vi.mock("@/components/animations/AnimationTriggerProvider", () => ({ useAnimationTrigger: () => ({ triggerAnimation }) }));
vi.mock("@/components/social-share/useShareVenue", () => {
  const venue = { name: "The Pour House", address: null, instagram: null, show: { name: true, address: true, instagram: true } };
  return { useShareVenue: () => ({ venue, ready: true }) };
});
// Stands in for the camera sheet. Its number is its own state: a rebuilt sheet, which would have lost the selfie, gets a new one.
vi.mock("@/components/social-share/StoryCaptureModal", () => ({
  StoryCaptureModal: ({ title, onClose }: { title: string; onClose: () => void }) => {
    const [mount] = useState(() => (sheetMounts.count += 1));
    return createElement("div", { role: "dialog", "data-mount": mount, "data-title": title }, createElement("button", { onClick: onClose }, "Close sheet"));
  },
}));

import { CategoryBlitzGame } from "@/components/category-blitz/CategoryBlitzGame";

const T0 = 1_700_000_000_000;
const makeRound = (id: string, mode: CategoryBlitzRound["mode"] = "standard"): CategoryBlitzRound => ({
  id,
  sessionId: "session-2",
  venueId: "venue-1",
  letter: "M",
  categorySetIndex: 0,
  categories: ["Fruits", "Countries", "Animals"],
  startedAt: new Date(Date.now()).toISOString(),
  endsAt: new Date(Date.now() + 180_000).toISOString(),
  status: "active",
  createdAt: new Date(Date.now()).toISOString(),
  scoredAt: null,
  mode,
});
const results = {
  roundId: "round-a",
  letter: "M",
  mode: "standard",
  results: [],
  totals: [
    { userId: "user-1", username: "Tester", points: 40 },
    { userId: "user-2", username: "Rival", points: 20 },
  ],
} as unknown as CategoryBlitzRoundResults;

const FINISHED: GameState = { phase: "complete", sessionId: "session-1", round: null, results, error: null };
const LOBBY: GameState = { phase: "idle", sessionId: null, round: null, results: null, error: null };

const advance = async (ms: number) => {
  for (let left = ms; left > 0; left -= 50) {
    await act(async () => {
      vi.advanceTimersByTime(Math.min(50, left));
    });
  }
};
let view: ReturnType<typeof render>;
const moveTo = async (next: GameState, ms = 200) => {
  game.current = next;
  await act(async () => view.rerender(createElement(CategoryBlitzGame)));
  await advance(ms);
};
const openSheet = async () => {
  game.current = FINISHED;
  view = render(createElement(CategoryBlitzGame));
  await advance(200);
  fireEvent.click(screen.getByRole("button", { name: "Take a victory selfie" }));
  await advance(50);
};
const closeSheet = async (ms = 100) => {
  fireEvent.click(screen.getByRole("button", { name: "Close sheet" }));
  await advance(ms);
};
const sheet = () => screen.queryByRole("dialog");
const finishScreen = () => screen.queryByText("Final Standings");
const lobby = () => screen.queryByText("No game is running right now.") ?? screen.queryByText("Game starts in");
const board = () => document.querySelector("[data-category-blitz-answer-list]");
const die = () => document.querySelector("[data-category-blitz-letter-die]");
const expectHeld = () => {
  expect(sheet()?.getAttribute("data-mount")).toBe("1");
  expect(finishScreen()).not.toBeNull();
  expect(board()).toBeNull();
  expect(die()).toBeNull();
};

beforeEach(() => {
  sheetMounts.count = 0;
  triggerAnimation.mockReset();
  markRevealDone.mockReset();
  vi.stubGlobal("fetch", vi.fn(async () => new Response('{"ok":false}')));
  vi.useFakeTimers({
    now: T0,
    toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date", "requestAnimationFrame", "cancelAnimationFrame", "performance"],
  });
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("Category Blitz holds the finish screen while its share sheet is open", () => {
  it("through the lobby and into the next game; closing shows the current screen", async () => {
    await openSheet();
    expectHeld();
    await moveTo(LOBBY);
    expectHeld();
    await moveTo({ ...LOBBY, phase: "answering", sessionId: "session-2", round: makeRound("round-b") });
    expectHeld();
    await closeSheet(DIE_ARRIVAL_TO_BADGE_MAX_MS + 2500);
    expect(sheet()).toBeNull();
    expect(finishScreen()).toBeNull();
    expect(board()).not.toBeNull();
  });

  it("closing in the lobby shows the lobby", async () => {
    await openSheet();
    await moveTo(LOBBY);
    await closeSheet();
    expect(sheet()).toBeNull();
    expect(finishScreen()).toBeNull();
    expect(lobby()).not.toBeNull();
  });

  it("closing while the game is still finished keeps the finish screen, and the lobby can then replace it", async () => {
    await openSheet();
    await closeSheet();
    expect(finishScreen()).not.toBeNull();
    await moveTo(LOBBY);
    expect(finishScreen()).toBeNull();
  });

  it("a dropped connection in the lobby doesn't take the sheet away", async () => {
    await openSheet();
    await moveTo({ ...LOBBY, error: "Failed to load" });
    expectHeld();
    await closeSheet();
    expect(screen.getByText("Connection error")).not.toBeNull();
  });

  it("no Majority Rules takeover plays over the sheet, or late once it closes", async () => {
    const flips = () => triggerAnimation.mock.calls.filter(([name]) => name === "CATEGORY_BLITZ_MODE_FLIP");
    await openSheet();
    await moveTo({ ...LOBBY, phase: "answering", sessionId: "session-2", round: makeRound("round-b", "reverse") }, 20_000);
    expectHeld();
    expect(flips()).toHaveLength(0);
    // The round's clock still runs, so scoring isn't held up by an open sheet.
    expect(markRevealDone).toHaveBeenCalledWith("round-b");
    await closeSheet(DIE_ARRIVAL_TO_BADGE_MAX_MS + 2500);
    expect(board()).not.toBeNull();
    expect(flips()).toHaveLength(0);
  });
});
