// @vitest-environment jsdom
// docs/tv-live-game-polish-plan.md Phase CR1.1: the first screen of a game enters after the "We're live" takeover, and a
// page opened in the middle of a game shows its screen at once. The movement itself is checked in Chromium by
// scripts/verify-tv-first-screen-entrances.mjs.
import { createElement, type ComponentProps } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ScreenTransition } from "@/components/venue-screen/ScreenTransition";
import { VenueScreenClient } from "@/components/venue-screen/VenueScreenClient";
import type { VenueScreenState } from "@/lib/venueScreen";
import { GO_LIVE_PANEL_MOUNT_MS } from "@/lib/venueScreenTiming";

// Never finishes by itself, so these tests see the moment the panel mounts under it.
vi.mock("@/components/venue-screen/TvGoLiveTakeover", () => ({ TvGoLiveTakeover: () => createElement("i", { "data-testid": "takeover" }) }));

const venue = { id: "venue-1", name: "Hightop Pub" };
const QUESTION = "Which planet is the largest?";

const idle = (): VenueScreenState => ({
  ok: true,
  mode: "idle",
  venue,
  liveTrivia: null,
  categoryBlitz: null,
  idle: { nextLiveTrivia: null, sponsorSlots: [], pickEm: null, allTimeLeaderboard: null, prizes: null },
  updatedAt: Date.now(),
});
const question = () =>
  ({
    ok: true,
    mode: "live-trivia",
    venue,
    liveTrivia: {
      phase: "question", gameId: "g1", roundNumber: 1, totalRounds: 4, category: "Space", question: QUESTION, media: null,
      questionIndex: 1, questionsPerRound: 15, correctAnswer: null, secondsRemaining: 45, revealEndsAt: null, leaderboard: null,
    },
    categoryBlitz: null,
    idle: null,
    updatedAt: Date.now(),
  }) as VenueScreenState;

/** The game's panel: ScreenTransition's own element. */
const panel = (container: HTMLElement) => container.querySelector<HTMLElement>('.flex-1[style*="will-change"]');

describe("ScreenTransition's first view", () => {
  afterEach(cleanup);

  const first = (props: { enterFirst?: boolean }) =>
    render(createElement(ScreenTransition, { transitionKey: "a", className: "view", ...props } as ComponentProps<typeof ScreenTransition>, "first"));
  const view = (container: HTMLElement) => container.querySelector<HTMLElement>(".view")!;

  it("enters with enterFirst", () => {
    const { container } = first({ enterFirst: true });
    expect(view(container).style.opacity).toBe("0");
    expect(view(container).style.transform).toContain("26px");
  });

  it("is just there without it", () => {
    const { container } = first({});
    expect(view(container).style.opacity).toBe("1");
    expect(view(container).style.transform).not.toContain("26px");
  });

  it("keeps the same element when the takeover ends", () => {
    const { container, rerender } = first({ enterFirst: true });
    const before = view(container);
    rerender(createElement(ScreenTransition, { transitionKey: "a", className: "view", enterFirst: false } as ComponentProps<typeof ScreenTransition>, "first"));
    expect(view(container)).toBe(before);
  });
});

describe("the venue display", () => {
  let answer: () => VenueScreenState = idle;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(answer()), { status: 200 })));
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  const open = (initialState: VenueScreenState) =>
    render(createElement(VenueScreenClient, { venueId: venue.id, initialState, intro: false }));
  const advance = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

  it("opened in the middle of a game, shows the question at once", () => {
    answer = question;
    const { container } = open(question());
    expect(container.textContent).toContain(QUESTION);
    expect(container.querySelector('[data-testid="takeover"]')).toBeNull();
    expect(panel(container)!.style.opacity).toBe("1");
    expect(panel(container)!.style.transform).not.toContain("26px");
  });

  it("after “We're live”, the first question enters", async () => {
    answer = idle;
    const { container } = open(idle());
    await advance(0);
    answer = question;
    for (let s = 0; s < 60 && !container.querySelector('[data-testid="takeover"]'); s += 1) await advance(1_000);
    expect(container.querySelector('[data-testid="takeover"]')).not.toBeNull();
    for (let waited = 0; waited < GO_LIVE_PANEL_MOUNT_MS && !panel(container); waited += 10) await advance(10);
    expect(container.textContent).toContain(QUESTION);
    expect(Number(panel(container)!.style.opacity)).toBeLessThan(0.5);
  });
});
