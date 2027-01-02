// @vitest-environment jsdom
// docs/tv-live-game-polish-plan.md Phase 4: a quieter screen. The TV asks the server when the screen is due to change, counts
// down from the server's own numbers whatever its clock says, and a passing second draws the countdown and nothing else.
import { createElement } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AutoScaleToFit } from "@/components/venue-screen/AutoScaleToFit";
import { VenueScreenClient } from "@/components/venue-screen/VenueScreenClient";
import type { VenueScreenState } from "@/lib/venueScreen";

const drawn = vi.hoisted(() => ({ questions: 0 }));
vi.mock("@/components/venue-screen/TvGoLiveTakeover", () => ({ TvGoLiveTakeover: () => null }));
// The cross-fade keeps its own real-time frames, which these clocks can't move. The browser run covers it.
vi.mock("@/components/venue-screen/ScreenTransition", async () => {
  const { createElement: h, Fragment } = await import("react");
  return { ScreenTransition: ({ transitionKey, children }: { transitionKey: string; children: React.ReactNode }) => h(Fragment, { key: transitionKey }, children) };
});
vi.mock("@/lib/tvType", async (original) => {
  const real = await original<typeof import("@/lib/tvType")>();
  return {
    ...real,
    questionType: (...args: Parameters<typeof real.questionType>) => {
      drawn.questions += 1;
      return real.questionType(...args);
    },
  };
});

const venue = { id: "venue-1", name: "Hightop Pub" };
/** The server's time when the test starts. The TV's clock starts here too, unless the test sets it wrong. */
const SERVER_START = Date.parse("2027-01-08T01:00:00.000Z");
/** Each way, in ms. */
const TRIP = 60;

let opened = 0;
const serverNow = () => SERVER_START + performance.now() - opened;
/** A game of questions that began `into` ms before the test, as the engine would answer. */
const game = ({ into = 0, answerMs = 60_000, revealMs = 15_000 } = {}) => () => {
  const elapsed = serverNow() - SERVER_START + into;
  const index = Math.floor(elapsed / (answerMs + revealMs)) + 1;
  const inQuestion = elapsed - (index - 1) * (answerMs + revealMs);
  const reveal = inQuestion >= answerMs;
  return {
    ok: true,
    mode: "live-trivia",
    venue,
    liveTrivia: {
      phase: reveal ? "reveal" : "question",
      gameId: "g1",
      roundNumber: 1,
      totalRounds: 4,
      category: "Space",
      question: `Question ${index}?`,
      media: null,
      questionIndex: index,
      questionsPerRound: 15,
      correctAnswer: reveal ? `Answer ${index}` : null,
      secondsRemaining: ((reveal ? answerMs + revealMs : answerMs) - inQuestion) / 1000,
      revealEndsAt: null,
      leaderboard: null,
    },
    categoryBlitz: null,
    idle: null,
    updatedAt: serverNow(),
  } as VenueScreenState;
};

let server: () => VenueScreenState | null = game();
/** When each request left the TV, in the server's time since the start. */
let asked: number[] = [];

const advance = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};
const mount = async () => {
  render(createElement(VenueScreenClient, { venueId: venue.id, initialState: server() as VenueScreenState, intro: false }));
  await advance(0);
};
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** The number in the ring, or beside the rail. */
const countdown = () => {
  const text = document.querySelector("main")?.textContent ?? "";
  return Number(/of 4(\d+)Seconds/.exec(text)?.[1] ?? /Next question(\d+)s/.exec(text)?.[1]);
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(SERVER_START);
  opened = performance.now();
  asked = [];
  drawn.questions = 0;
  server = game();
  window.localStorage.clear();
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
  vi.stubGlobal("fetch", async () => {
    asked.push(serverNow() - SERVER_START);
    await wait(TRIP);
    const state = server();
    await wait(TRIP);
    if (!state) throw new TypeError("Failed to fetch");
    return new Response(JSON.stringify(state), { status: 200 });
  });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("asking at the right moments", () => {
  // 45 s is the answer time another branch brings: no length is written into the TV.
  it.each([60_000, 45_000])("asks within 300 ms of each change over three questions (%d ms to answer)", async (answerMs) => {
    server = game({ answerMs });
    await mount();
    const block = answerMs + 15_000;
    await advance(block * 3 - 1_000);
    for (const due of [0, 1, 2].flatMap((i) => [i * block + answerMs, (i + 1) * block]).slice(0, -1)) {
      const first = asked.find((at) => at >= due);
      expect(first, `change at ${due}`).toBeDefined();
      expect((first as number) - due).toBeLessThanOrEqual(300);
    }
  });

  it("the answer and the next question are on screen within half a second of their time", async () => {
    await mount();
    await advance(59_900);
    expect(document.body.textContent).not.toContain("Answer 1");
    await advance(500);
    expect(document.body.textContent).toContain("Answer 1");
    await advance(14_500);
    expect(document.body.textContent).not.toContain("Question 2?");
    await advance(600);
    expect(document.body.textContent).toContain("Question 2?");
  });

  it("asks about 8 times a minute", async () => {
    await mount();
    await advance(75_000 * 4);
    expect(asked.length / 5).toBeLessThanOrEqual(8);
    // And never leaves the screen alone for longer than the safety poll.
    const gaps = asked.slice(1).map((at, i) => at - asked[i]);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(12_500);
  });

  it("a request that fails at the change is asked again at once", async () => {
    await mount();
    await advance(59_000);
    const real = server;
    let failed = 0;
    server = () => {
      if (serverNow() - SERVER_START < 60_000 || failed > 0) return real();
      failed += 1;
      return null;
    };
    await advance(2_000);
    expect(failed).toBe(1);
    expect(asked.filter((at) => at >= 60_000 && at < 60_700)).toHaveLength(2);
    expect(document.body.textContent).toContain("Answer 1");
  });

  it("an outage across the change recovers once the server is back", async () => {
    await mount();
    await advance(30_000);
    const real = server;
    server = () => null;
    await advance(40_000);
    server = real;
    await advance(16_000);
    expect(document.body.textContent).not.toContain("Unable to refresh");
  });
});

describe("counting down", () => {
  it.each([0, 30_000, -30_000, 86_400_000])("is right on a TV whose clock is %d ms off", async (offBy) => {
    vi.setSystemTime(SERVER_START + offBy);
    await mount();
    await advance(20_000);
    expect(countdown()).toBe(40);
    await advance(25_500);
    expect(countdown()).toBe(15);
    // The answer's own countdown too: it used to be compared with the TV's clock.
    await advance(19_500);
    expect(document.body.textContent).toContain("Answer 1");
    expect(countdown()).toBe(10);
  });

  it("isn't bent when the TV's clock is put right mid-question", async () => {
    vi.setSystemTime(SERVER_START - 3_600_000);
    await mount();
    await advance(15_000);
    vi.setSystemTime(SERVER_START + 15_000);
    await advance(500);
    expect(countdown()).toBe(45);
  });

  it("a page that took 4 s to load catches up with its first request", async () => {
    const initialState = server() as VenueScreenState;
    await vi.advanceTimersByTimeAsync(4_000);
    render(createElement(VenueScreenClient, { venueId: venue.id, initialState, intro: false }));
    await advance(1_500);
    expect(countdown()).toBe(55);
  });
});

describe("drawing only what changed", () => {
  it("a passing second never draws the question again", async () => {
    await mount();
    await advance(22_000);
    const before = { questions: drawn.questions, asked: asked.length, seconds: countdown() };
    expect(before.questions).toBeGreaterThan(0);
    await advance(8_000);
    expect(countdown()).toBe(before.seconds - 8);
    expect(asked.length).toBe(before.asked);
    expect(drawn.questions).toBe(before.questions);
  });

  it("content is measured when it changes, and not when a screen is drawn again", () => {
    vi.useRealTimers();
    let measured = 0;
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(500);
    vi.spyOn(Element.prototype, "scrollWidth", "get").mockReturnValue(1000);
    vi.spyOn(Element.prototype, "scrollHeight", "get").mockImplementation(function (this: Element) {
      measured += 1;
      // Entrances are left out of every measurement.
      expect(this.querySelector("[data-measuring]")).not.toBeNull();
      return this.textContent === "long" ? 1000 : 500;
    });
    // `children` is required, and comes as the third argument.
    const props = (contentKey: string) => ({ contentKey }) as Parameters<typeof AutoScaleToFit>[0];
    const draw = (text: string) => createElement(AutoScaleToFit, props(text), createElement("p", null, text));
    const view = render(draw("short"));
    const scale = () => view.container.querySelector("[data-auto-scale-to-fit]")?.getAttribute("data-auto-scale-to-fit");
    expect(measured).toBe(1);
    expect(scale()).toBe("1");
    view.rerender(draw("short"));
    view.rerender(draw("short"));
    expect(measured).toBe(1);
    view.rerender(draw("long"));
    expect(measured).toBe(2);
    expect(scale()).toBe("0.5");
    expect(view.container.querySelector("[data-measuring]")).toBeNull();
    // `data-[measuring]:[&_*]:…` looks the same and asks for the mark on the words instead of around them.
    expect(view.container.innerHTML.replaceAll("&amp;", "&")).toContain("[&[data-measuring]_*:not([data-fit-keep])]:!transform-none");
  });
});
