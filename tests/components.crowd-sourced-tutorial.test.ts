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
  it("are Andrew's five cards, word for word (D126)", () => {
    expect(CROWD_SOURCED_CARDS.map((c) => `${c.heading} ${c.body}`)).toEqual([
      "We surveyed people, now you have to guess what the top answers were. The more popular the answer, the more points you earn for your team.",
      "One player answers at a time. They can type their own answer, or tap a response from a teammate.",
      "Three wrong guesses ends the round for your team. Running out of time also counts as a wrong guess.",
      "That gives the other team a chance to steal that round’s points. One correct guess is all they need.",
      "After five rounds, everyone answers 3 final questions. The game counts the best answer from each team and awards you double points.",
    ]);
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
    expect(cards).toContain("Four wrong guesses ends the round");
    expect(cards).toContain("After seven rounds, everyone answers 6 final questions.");
    expect(cards).toContain("awards you triple points.");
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
    const labels: string[] = PRACTICE.answers.map((a) => a.label);
    expect(PRACTICE.wrong.filter((w) => labels.includes(w))).toEqual([]);
  });
});

describe("each card shows its rule happening", () => {
  it("1: a right answer joins the stage, a wrong one doesn't, and nothing waits for the network", () => {
    card(0);
    expect(screen.getByText("Practice")).toBeTruthy();
    expect(screen.getByText(PRACTICE.question)).toBeTruthy();
    expect(screen.getByText("Try one")).toBeTruthy();
    expect(stage().getAttribute("aria-label")).toContain("nobody yet");

    fireEvent.click(screen.getByRole("button", { name: "Pepperoni" }));
    expect(screen.getByText("46 in 100 said it: +46")).toBeTruthy();
    expect(stage().getAttribute("aria-label")).toContain("Pepperoni, 46");

    fireEvent.click(screen.getByRole("button", { name: "Candy" }));
    expect(screen.getByText("Nobody said that")).toBeTruthy();
    expect(stage().dataset.lights).toBe("2");
    expect(stage().getAttribute("aria-label")).toContain("nobody yet");

    fireEvent.click(screen.getByRole("button", { name: "Olives" }));
    expect(screen.getByText("6 in 100 said it: +6")).toBeTruthy();
    expect(stage().dataset.lights).toBe("3");
    expect(fetch).not.toHaveBeenCalled();
  });

  const box = () => document.querySelector("[data-box]")?.textContent;
  const out = () => document.querySelectorAll("[data-out]").length;
  const holder = () => document.querySelector<HTMLElement>("[data-has]");
  const best = () => [...document.querySelectorAll("[data-best]")].map((el) => el.textContent);

  it("2: an answer is typed, then a teammate's is tapped, and it plays again", async () => {
    vi.useFakeTimers();
    card(1);
    expect(box()).toBe("");
    await pass(900);
    expect(box()).toBe("P");
    for (let i = 1; i < "Pepperoni".length; i += 1) await pass(110);
    expect(box()).toBe("Pepperoni");
    await pass(1_500);
    expect(box()).toBe("");
    await pass(700);
    expect(box()).toBe("Sausage");
    expect(screen.getByRole("button", { name: "Sausage" }).getAttribute("aria-pressed")).toBe("true");
    await pass(2_200);
    expect(box()).toBe("");
  });

  it("2: tapping an idea for real fills the box and stops the show", async () => {
    vi.useFakeTimers();
    card(1);
    fireEvent.click(screen.getByRole("button", { name: "Olives" }));
    expect(box()).toBe("Olives");
    await pass(20_000);
    expect(box()).toBe("Olives");
    fireEvent.click(screen.getByRole("button", { name: "Sausage" }));
    expect(box()).toBe("Sausage");
  });

  it("3: two wrong guesses and the clock each put out a light, then the round is over", async () => {
    vi.useFakeTimers();
    card(2);
    const over = () => !screen.getByText("Round over").className.includes("opacity-0");
    expect(document.querySelectorAll("li")).toHaveLength(RULES.missesPerBoard);
    expect(screen.getByText("Out of time")).toBeTruthy();
    expect(out()).toBe(0);
    await pass(900);
    expect(out()).toBe(1);
    await pass(1_100);
    await pass(1_100);
    expect([out(), over()]).toEqual([3, false]);
    await pass(900);
    expect(over()).toBe(true);
    await pass(2_800);
    expect([out(), over()]).toEqual([0, false]);
  });

  it("4: one right guess and the round's points cross to the other team", async () => {
    vi.useFakeTimers();
    card(3);
    expect(holder()?.dataset.side).toBe("regulars");
    expect(holder()?.textContent).toContain("65");
    for (const ms of [1_300, 1_300, 1_000]) await pass(ms);
    expect(screen.getByText("Correct!").className).not.toContain("opacity-0");
    expect(document.querySelectorAll("[data-has]")).toHaveLength(1);
    expect(holder()?.dataset.side).toBe("walk_ins");
    expect(holder()?.textContent).toContain("65");
  });

  it("5: each team's best answer is lit, and doubled", async () => {
    vi.useFakeTimers();
    card(4);
    expect(screen.getByText("Final question 1 of 3")).toBeTruthy();
    expect(best()).toEqual([]);
    await pass(1_500);
    expect(best()).toEqual(["Pepperoni46", "Sausage19"]);
    expect(screen.getByText("46 × 2 = 92")).toBeTruthy();
    expect(screen.getByText("19 × 2 = 38")).toBeTruthy();
  });

  it("with Reduce Motion each shows how it ends, and stays there", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduced-motion") }));
    const ends = [() => box() === "Sausage", () => out() === 3, () => holder()?.dataset.side === "walk_ins", () => best().length === 2];
    for (const [i, ended] of ends.entries()) {
      card(i + 1);
      await pass(0);
      expect(ended(), `card ${i + 2}`).toBe(true);
      await pass(20_000);
      expect(ended(), `card ${i + 2}, later`).toBe(true);
      cleanup();
    }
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

  it("shows five cards, each with its picture, ending on Pick your team", async () => {
    signIn("a");
    page();
    await settle();
    for (let i = 0; i < CROWD_SOURCED_CARDS.length; i += 1) {
      expect(heading(i), CROWD_SOURCED_CARDS[i].heading).toBeTruthy();
      expect(document.querySelector("[data-lights], [data-box], [role=img][aria-label]"), `card ${i + 1}`).toBeTruthy();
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
    expect(startGameSession).not.toHaveBeenCalled();
    vi.useFakeTimers();
    fireEvent.click(button("Pick your team") as HTMLElement);
    await pass(400);
    expect(inGame()).toBeTruthy();
    expect(fetch).not.toHaveBeenCalled();
    expect(vi.mocked(startGameSession).mock.calls).toEqual([["crowd-sourced"]]);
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
