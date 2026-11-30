// @vitest-environment jsdom
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseCsv } from "@/lib/crowdSourced/content/csv";
import {
  CROWD_SOURCED_CARDS,
  CROWD_SOURCED_HINTS,
  CROWD_SOURCED_RULES_SHEET,
  PRACTICE,
} from "@/lib/crowdSourced/howToPlay";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";

// The tutorial, the rules sheet and the first-time hints (docs/crowd-sourced-plan.md Phase 9). createElement, not JSX
// (*.test.ts glob). Whether it all fits at 350 px and 289 px is checked in a browser: jsdom can't lay out.

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/crowd-sourced" }));
vi.mock("@/lib/haptics", () => ({ haptic: vi.fn() }));
vi.mock("@/components/ui/PageShell", () => ({ PageShell: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/components/venue/VenuePresenceBoundary", () => ({
  VenuePresenceBoundary: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/lib/analytics", () => ({ startGameSession: vi.fn(), endCurrentGameSession: vi.fn() }));
vi.mock("@/components/crowd-sourced/CrowdSourcedScreens", () => ({
  CrowdSourcedScreens: ({ initialCode }: { initialCode: string | null }) => `THE GAME ${initialCode ?? ""}`,
}));

const { CrowdSourced } = await import("@/components/crowd-sourced/CrowdSourced");
const { CrowdSourcedGame } = await import("@/components/crowd-sourced/CrowdSourcedGame");
const { devGame } = await import("@/components/crowd-sourced/fx/devGames");
const { startGameSession } = await import("@/lib/analytics");
const { hasSeenTutorialRecently, TUTORIAL_REPEAT_AFTER_MS } = await import("@/lib/gameOnboarding");
const { CrowdSourcedCardArt } = await import("@/components/crowd-sourced/tutorial/CardArt");
const { Hint } = await import("@/components/crowd-sourced/tutorial/Hint");
const { HowToPlayButton, useHowToPlay } = await import("@/components/crowd-sourced/tutorial/HowToPlay");

const sheetText = (): string => CROWD_SOURCED_RULES_SHEET.flatMap((s) => [s.title, ...s.lines]).join(" ");

const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

const card = (stepIndex: number) => render(createElement(CrowdSourcedCardArt, { stepIndex }));
const stage = () => document.querySelector("[data-lights]") as HTMLElement;

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("a card asked the network"))));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the words", () => {
  it("are the plan's six cards", () => {
    expect(CROWD_SOURCED_CARDS.map((c) => c.heading)).toEqual([
      "We asked a crowd of people",
      "Who plays the round?",
      "Take turns",
      "Three misses, you’re done",
      "Then it’s the Swing",
      "Closing Time",
    ]);
    expect(CROWD_SOURCED_CARDS[5].body).toBe(
      "After five rounds, everyone answers three last questions. Only your team’s best answer counts, doubled.",
    );
  });

  it("take every number from rules.ts", async () => {
    vi.resetModules();
    vi.doMock("@/lib/crowdSourced/rules", () => ({
      CROWD_SOURCED_RULES: {
        ...RULES,
        crowdSize: 200,
        boardsPerGame: 7,
        boardMultipliers: [1, 2, 3, 4, 5, 6, 7],
        halftimeAfterBoard: 4,
        closingQuestions: 6,
        closingMultiplier: 3,
        missesPerBoard: 4,
        tipOffPairs: 5,
        duplicateRetries: 3,
        suggestionsPerTurn: 9,
        skipAfterTimeouts: 6,
        forfeitAfterMs: 90_000,
        ms: { ...RULES.ms, turn: 41_000, closing: 17_000 },
      },
    }));
    const changed = await import("@/lib/crowdSourced/howToPlay");
    vi.doUnmock("@/lib/crowdSourced/rules");
    const cards = changed.CROWD_SOURCED_CARDS.flatMap((c) => [c.heading, c.body]).join(" ");
    expect(cards).toContain("Four misses, you’re done");
    expect(cards).toContain("After seven rounds, everyone answers six last questions.");
    expect(cards).toContain("best answer counts, tripled.");
    const sheet = changed.CROWD_SOURCED_RULES_SHEET.flatMap((s) => s.lines).join(" ");
    for (const said of [
      "share of 200", "After five tries", "41 seconds each", "up to 9 ideas", "three more tries", "Four misses end it",
      "Seven rounds, worth ×1, ×2, ×3, ×4, ×5, ×6, ×7. Halftime after round 4.",
      "Six questions, 17 seconds each.", "counts, tripled.", "six turns in a row", "for 90 seconds",
    ]) {
      expect(sheet).toContain(said);
    }
    expect(changed.CROWD_SOURCED_HINTS.closing).toContain("tripled");
  });

  it("say today's rules", () => {
    const sheet = sheetText();
    expect(sheet).toContain("30 seconds each");
    expect(sheet).toContain("×1, ×1, ×2, ×2, ×3");
    expect(sheet).toContain("Halftime after round 3");
    expect(sheet).toContain("20 seconds each");
    expect(sheet).toContain("45 seconds");
    expect(Object.keys(CROWD_SOURCED_HINTS)).toEqual(["tip_off", "swing", "closing"]);
  });

  // The practice numbers are made up, so the practice question must never be one real people are asked.
  it("keeps the practice question out of the survey", () => {
    const [header, ...rows] = parseCsv(readFileSync("data/crowd-sourced/starter-questions.csv", "utf8"));
    const asked = rows.map((r) => r[header.indexOf("question")]);
    if (existsSync("data/crowd-sourced/boards.json")) {
      asked.push(...(JSON.parse(readFileSync("data/crowd-sourced/boards.json", "utf8")) as { question: string }[]).map((b) => b.question));
    }
    expect(asked.length).toBeGreaterThanOrEqual(100);
    expect(asked).not.toContain(PRACTICE.question);
    const points: number[] = PRACTICE.answers.map((a) => a.points);
    expect(points).toEqual([...points].sort((a, b) => b - a));
    expect(points.reduce((a, b) => a + b)).toBeLessThanOrEqual(RULES.crowdSize);
    expect(PRACTICE.answers.map((a) => a.label)).not.toContain(PRACTICE.wrong);
  });
});

describe("each card shows its rule happening", () => {
  it("1: a right answer joins the stage, a wrong one doesn't, and nothing waits for the network", () => {
    card(0);
    expect(screen.getByText("Practice")).toBeTruthy();
    expect(screen.getByText(PRACTICE.question)).toBeTruthy();
    expect(screen.getByText("Try one")).toBeTruthy();
    expect(stage().getAttribute("aria-label")).toContain("nobody yet");

    fireEvent.click(screen.getByRole("button", { name: "The mic" }));
    expect(screen.getByText("29 in 100 said it: +29")).toBeTruthy();
    expect(stage().getAttribute("aria-label")).toContain("The mic, 29");

    fireEvent.click(screen.getByRole("button", { name: "Math" }));
    expect(screen.getByText("Nobody said that")).toBeTruthy();
    expect(stage().dataset.lights).toBe("2");
    expect(stage().getAttribute("aria-label")).toContain("nobody yet");

    fireEvent.click(screen.getByRole("button", { name: "Drinks" }));
    expect(screen.getByText("24 in 100 said it: +24")).toBeTruthy();
    expect(stage().dataset.lights).toBe("3");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("2: the two openers' answers, and whose round it is", () => {
    card(1);
    const text = document.body.textContent;
    expect(text).toContain("29 in 100");
    expect(text).toContain("24 in 100");
    expect(screen.getByText("Your team plays")).toBeTruthy();
    expect(document.querySelectorAll("[data-won]")).toHaveLength(1);
  });

  it("3: tapping an idea fills the box of whoever is up", () => {
    card(2);
    expect(screen.getByText("Tap an idea")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /A cold/ }));
    expect(screen.queryByText("Tap an idea")).toBeNull();
    expect(screen.getByText("Lock it").parentElement?.textContent).toContain("A cold");
    fireEvent.click(screen.getByRole("button", { name: /The song/ }));
    expect(screen.getByText("Lock it").parentElement?.textContent).toContain("The song");
  });

  it("4: three misses, one of them the clock, and the lights go out one by one", async () => {
    vi.useFakeTimers();
    card(3);
    expect(stage().dataset.lights).toBe("3");
    expect(screen.getByText("Out of time")).toBeTruthy();
    expect(screen.getAllByText("Miss")).toHaveLength(RULES.missesPerBoard);
    await pass(600);
    expect(stage().dataset.lights).toBe("2");
    await pass(600);
    await pass(600);
    expect(stage().dataset.lights).toBe("0");
    expect(document.querySelectorAll("li.opacity-0")).toHaveLength(0);
  });

  it("5: the stage tips to the other team, with the pot and both outcomes", async () => {
    vi.useFakeTimers();
    card(4);
    expect(stage().dataset.lean).toBeUndefined();
    await pass(900);
    expect(stage().dataset.lean).toBe("walk_ins");
    expect(screen.getByText("53 points up for grabs")).toBeTruthy();
    expect(screen.getByText("They take it all")).toBeTruthy();
    expect(screen.getByText("You keep it")).toBeTruthy();
  });

  it("6: the best of three answers is lit, and doubled", () => {
    card(5);
    expect(screen.getByText(PRACTICE.question)).toBeTruthy();
    expect(screen.getByText("Best answer: 29 × 2 = +58")).toBeTruthy();
    const best = document.querySelectorAll<HTMLElement>("[data-best]");
    expect(best).toHaveLength(1);
    expect(within(best[0]).getByText("jess")).toBeTruthy();
  });

  it("with Reduce Motion everything is there at once", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduced-motion") }));
    card(3);
    await pass(0);
    expect(stage().dataset.lights).toBe("0");
  });

  // CLAUDE.md: never a label under 14px inside tutorial art.
  it("never goes under 14px", () => {
    const dir = path.join("components", "crowd-sourced", "tutorial");
    for (const file of ["CardArt.tsx"]) {
      const source = readFileSync(path.join(dir, file), "utf8");
      expect([...source.matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g)].filter((m) => Number(m[1]) < 14)).toEqual([]);
      expect(source).not.toMatch(/text-(xs|sm|caption|footnote)\b/);
    }
    expect(readdirSync(dir)).toContain("CardArt.tsx");
  });
});

describe("first-time hints", () => {
  const hint = (name: "tip_off" | "swing" | "closing", hidden = false) => createElement(Hint, { key: name, hint: name, hidden });
  const said = (name: keyof typeof CROWD_SOURCED_HINTS) => screen.queryByText(CROWD_SOURCED_HINTS[name]);

  it("shows each once, and stays while it is on screen", () => {
    const view = render(hint("swing"));
    expect(said("swing")).toBeTruthy();
    view.rerender(hint("swing"));
    expect(said("swing")).toBeTruthy();
    cleanup();
    render(hint("swing"));
    expect(said("swing")).toBeNull();
    cleanup();
    render(hint("tip_off"));
    expect(said("tip_off")).toBeTruthy();
  });

  it("isn't used up while there's no room for it", () => {
    const view = render(hint("closing", true));
    expect(said("closing")).toBeNull();
    view.rerender(hint("closing"));
    expect(said("closing")).toBeTruthy();
    // The keyboard coming up and going down doesn't take it away.
    view.rerender(hint("closing", true));
    view.rerender(hint("closing"));
    expect(said("closing")).toBeTruthy();
  });

  it("is remembered per player", () => {
    window.localStorage.setItem("tp:account-id", "account-a");
    render(hint("swing"));
    cleanup();
    window.localStorage.setItem("tp:account-id", "account-b");
    render(hint("swing"));
    expect(said("swing")).toBeTruthy();
  });

  it("shows when storage is blocked, rather than failing", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    render(hint("swing"));
    expect(said("swing")).toBeTruthy();
    vi.restoreAllMocks();
  });
});

describe("the rules sheet", () => {
  const Host = ({ asked }: { asked: string | null }) => {
    const rules = useHowToPlay(asked);
    return createElement("div", null, createElement(HowToPlayButton, { onClick: rules.show }), rules.sheet);
  };
  const host = (asked: string | null) => createElement(Host, { asked });
  const open = () => fireEvent.click(screen.getByRole("button", { name: "How to play" }));
  const sheet = () => screen.queryByRole("dialog");

  it("opens with every section and closes by button or Escape", () => {
    render(host(null));
    expect(sheet()).toBeNull();
    open();
    for (const section of CROWD_SOURCED_RULES_SHEET) {
      expect(within(sheet() as HTMLElement).getByRole("heading", { name: section.title })).toBeTruthy();
    }
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(sheet()).toBeNull();
    open();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(sheet()).toBeNull();
  });

  it("gets out of the way when the player is suddenly asked, and stays shut afterwards", () => {
    const view = render(host(null));
    open();
    view.rerender(host("turn:3"));
    expect(sheet()).toBeNull();
    view.rerender(host(null));
    expect(sheet()).toBeNull();
  });

  it("stays open for a player who opens it while being asked, until the next question", () => {
    const view = render(host("turn:3"));
    open();
    expect(sheet()).toBeTruthy();
    view.rerender(host("turn:3"));
    expect(sheet()).toBeTruthy();
    view.rerender(host(null));
    expect(sheet()).toBeTruthy();
    view.rerender(host("turn:5"));
    expect(sheet()).toBeNull();
  });
});

describe("the page: cards the first time, then the game", () => {
  const signIn = (account: string) => {
    window.localStorage.setItem("tp:user-id", `user-${account}`);
    window.localStorage.setItem("tp:venue-id", "venue-1");
    window.localStorage.setItem("tp:account-id", account);
  };
  const page = () => render(createElement(CrowdSourced, { initialCode: "KRVT" }));
  const settle = () => act(async () => void (await Promise.resolve()));
  const heading = (i: number) => screen.queryByText(CROWD_SOURCED_CARDS[i].heading);
  const button = (name: string) => screen.queryByRole("button", { name });
  const inGame = () => screen.queryByText("THE GAME KRVT");

  it("shows six cards, each with its picture, ending on Pick your team", async () => {
    signIn("a");
    page();
    await settle();
    for (let i = 0; i < CROWD_SOURCED_CARDS.length; i += 1) {
      expect(heading(i), CROWD_SOURCED_CARDS[i].heading).toBeTruthy();
      expect(document.querySelector("[data-lights]"), `card ${i + 1}`).toBeTruthy();
      const last = i === CROWD_SOURCED_CARDS.length - 1;
      expect(Boolean(button("Skip"))).toBe(!last);
      expect(Boolean(button("Pick your team"))).toBe(last);
      if (!last) {
        fireEvent.click(button("Next") as HTMLElement);
        // The card before is still sliding out.
        await act(async () => void (await new Promise((done) => setTimeout(done, 400))));
      }
    }
    expect(inGame()).toBeNull();
    vi.useFakeTimers();
    fireEvent.click(button("Pick your team") as HTMLElement);
    await pass(400);
    expect(inGame()).toBeTruthy();
    expect(fetch).not.toHaveBeenCalled();
    // The database doesn't list this game yet (Phase 11), so no play session is sent for it to reject.
    expect(startGameSession).not.toHaveBeenCalled();
  });

  it("Skip goes straight in, and the cards never come back for that player", async () => {
    signIn("a");
    vi.useFakeTimers();
    page();
    await pass(0);
    fireEvent.click(button("Skip") as HTMLElement);
    await pass(400);
    expect(inGame()).toBeTruthy();
    cleanup();

    vi.setSystemTime(Date.now() + TUTORIAL_REPEAT_AFTER_MS * 400);
    page();
    await pass(0);
    expect(inGame()).toBeTruthy();
    expect(heading(0)).toBeNull();
    expect(hasSeenTutorialRecently("crowd-sourced")).toBe(true);
    cleanup();

    // Someone else signing in on the same phone hasn't seen them.
    signIn("b");
    page();
    await pass(0);
    expect(heading(0)).toBeTruthy();
  });

  it("follows the account to another bar's profile", async () => {
    signIn("a");
    vi.useFakeTimers();
    page();
    await pass(0);
    fireEvent.click(button("Skip") as HTMLElement);
    cleanup();
    window.localStorage.setItem("tp:user-id", "user-at-another-bar");
    expect(hasSeenTutorialRecently("crowd-sourced")).toBe(true);
  });

  it("Back on the first card records nothing", async () => {
    signIn("a");
    page();
    await settle();
    fireEvent.click(button("Back") as HTMLElement);
    expect(hasSeenTutorialRecently("crowd-sourced")).toBe(false);
  });

  it("someone not signed in to a venue gets the way in, not the cards", async () => {
    page();
    await settle();
    expect(screen.getByText("Open this from your venue")).toBeTruthy();
    expect(heading(0)).toBeNull();
  });
});

describe("during a game", () => {
  type Now = ReturnType<typeof devGame>;
  const element = (game: Now) =>
    createElement(CrowdSourcedGame, {
      game,
      offsetMs: 0,
      offline: false,
      message: null,
      moments: [],
      onBack: vi.fn(),
      onSubmit: vi.fn(async () => null),
      onSuggest: vi.fn(async () => null),
      onRematch: vi.fn(async () => null),
      onLobby: vi.fn(),
    });
  const board = {
    number: 1, of: 5, multiplier: 1, question: "A question?", people: 40, answers: [], pot: 0, misses: 0, holder: null,
    pair: 1, openers: { regulars: "r1", walk_ins: "w1" }, answered: [], tipOffResult: null, activeSeatId: null, retry: null,
    turnResult: null, swingResult: null, paid: null,
  };
  const closing = { number: 1, of: 3, tiebreaker: false, question: "Another?", people: 40, answers: [], answered: [], result: null };
  const tipOff = () => devGame({ phase: "tip_off", board });
  const turn = (up: string) => devGame({ phase: "turn", board: { ...board, holder: "regulars", activeSeatId: up } });
  const hints = () => [...document.querySelectorAll("[data-hint]")].map((el) => el.getAttribute("data-hint"));

  it("hints once on the Tip-Off, the Swing and Closing Time, and nowhere else", () => {
    const view = render(element(devGame({ phase: "board_intro", board })));
    expect(hints()).toEqual([]);
    view.rerender(element(tipOff()));
    expect(hints()).toEqual(["tip_off"]);
    view.rerender(element(turn("r1")));
    expect(hints()).toEqual([]);
    view.rerender(element(tipOff()));
    expect(hints()).toEqual([]);
    view.rerender(element(devGame({ phase: "swing", board: { ...board, holder: "walk_ins", activeSeatId: "r1", misses: 3 } })));
    expect(hints()).toEqual(["swing"]);
    view.rerender(element(devGame({ phase: "closing", closing })));
    expect(hints()).toEqual(["closing"]);
  });

  it("keeps How to play to hand on every screen, and shuts it when this player is up", () => {
    const view = render(element(turn("r1")));
    fireEvent.click(screen.getByRole("button", { name: "How to play" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    // This player (r2) is asked.
    view.rerender(element(turn("r2")));
    expect(screen.queryByRole("dialog")).toBeNull();
    // Still there to open.
    fireEvent.click(screen.getByRole("button", { name: "How to play" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    view.rerender(element(devGame({ phase: "halftime", board })));
    expect(screen.getByRole("button", { name: "How to play" })).toBeTruthy();
    view.rerender(element(devGame({ phase: "complete", result: { reason: "played", winners: ["regulars"] } })));
    expect(screen.getByRole("button", { name: "How to play" })).toBeTruthy();
  });

  it("keeps the sheet up while the screen changes under a player who isn't asked", () => {
    const view = render(element(turn("r1")));
    fireEvent.click(screen.getByRole("button", { name: "How to play" }));
    view.rerender(element(devGame({ phase: "halftime", board })));
    expect(screen.getByRole("dialog")).toBeTruthy();
  });
});
