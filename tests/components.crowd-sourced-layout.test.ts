// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CrowdSourcedGame } from "@/components/crowd-sourced/CrowdSourcedGame";
import { devStates } from "@/components/crowd-sourced/fx/devGames";
import { seatNow } from "@/lib/crowdSourced/seat";
import type { GameNow } from "@/lib/crowdSourced/words";

// The game screen's rows (docs/crowd-sourced-phone-clarity-plan.md, "Layout"). jsdom can't lay out, so the sizes here are
// made up; whether real words fit real phones is `npm run crowd-sourced:screens`.

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/crowd-sourced" }));

const noop = async () => null;
const props = (game: GameNow, over: Record<string, unknown> = {}) => ({
  game, offsetMs: 0, offline: false, message: null, moments: [], onBack: () => undefined, onSubmit: noop, onSuggest: noop, onRematch: noop, onLobby: () => undefined, ...over,
});
const show = (state: string, over: Record<string, unknown> = {}) => render(createElement(CrowdSourcedGame, props(devStates()[state], over)));
const rowsOf = (el: HTMLElement) => el.querySelector("[data-moment]") as HTMLElement;

/** How tall the rows are after so many steps, on a screen of this size. */
const layOut = ({ width, height, tall }: { width: number; height: number; tall: (steps: number) => number }) => {
  const isFrame = (el: HTMLElement) => el.firstElementChild?.hasAttribute("data-moment");
  const steps = (el: HTMLElement) => (el.closest<HTMLElement>("[data-moment]")?.dataset.give ?? "").split(" ").filter((x) => x && x !== "small").length;
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function get(this: HTMLElement) { return isFrame(this) ? width : 0; });
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function get(this: HTMLElement) { return isFrame(this) ? height : 0; });
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function get(this: HTMLElement) { return this.hasAttribute("data-area") ? tall(steps(this)) : 0; });
};

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("what gives way", () => {
  it("nothing, when everything fits", () => {
    layOut({ width: 393, height: 793, tall: () => 700 });
    expect(rowsOf(show("turn-answering").container).dataset.give).toBe("");
  });

  it("only as much as it takes, in the plan's order", () => {
    layOut({ width: 393, height: 793, tall: (steps) => 1_000 - steps * 80 });
    expect(rowsOf(show("turn-answering").container).dataset.give).toBe("chips strip name");
  });

  it("a small phone starts smaller, and the list scrolls only once nothing else is left", () => {
    layOut({ width: 375, height: 553, tall: () => 9_999 });
    expect(rowsOf(show("round-reveal-long").container).dataset.give).toBe("small chips strip name question status list scroll");
  });

  it("comes back when there's room again", () => {
    let tall = 9_999;
    layOut({ width: 393, height: 793, tall: () => tall });
    const view = show("turn-answering");
    const frame = rowsOf(view.container).parentElement as HTMLElement;
    expect(rowsOf(view.container).dataset.give).toContain("scroll");
    expect(frame.hasAttribute("data-scroll")).toBe(true);
    tall = 500;
    view.rerender(createElement(CrowdSourcedGame, props(devStates()["turn-answering"])));
    expect(rowsOf(view.container).dataset.give).toBe("");
    expect(frame.hasAttribute("data-scroll")).toBe(false);
  });

  it("the round's name goes; How to play, Sound and Report stay (CR1.2, F3)", () => {
    const { container } = show("turn-answering", { onReport: () => undefined });
    for (const label of ["Report or block a player", "How to play", "Sound"]) {
      for (let el = container.querySelector(`[aria-label="${label}"]`); el && el !== container; el = el.parentElement) {
        expect(el.className, label).not.toContain("group-data-[give~=name]/frame:hidden");
      }
    }
    expect([...container.querySelectorAll("p")].some((p) => p.className.includes("group-data-[give~=name]/frame:hidden"))).toBe(true);
  });
});

describe("the rows", () => {
  it("every state: the question's screens can't scroll; halftime and the finish may", () => {
    for (const name of Object.keys(devStates())) {
      const { container, unmount } = show(name);
      const frame = rowsOf(container).parentElement as HTMLElement;
      expect(frame.className.includes("overflow-clip"), name).toBe(!/^(halftime|finish)/.test(name));
      unmount();
    }
  });

  it("the strip: misses while a round is played, none in Closing Time; the clock and the pot are read out", () => {
    const strip = show("turn-answering").container.querySelector("[data-stage=strip]") as HTMLElement;
    expect(strip.closest("[aria-hidden]")).toBeNull();
    expect(strip.textContent).toContain("Pot 46");
    expect(strip.querySelector("[role=timer]")?.closest("[aria-hidden]")).toBeNull();
    expect(strip.querySelector("[aria-label^=Misses]")?.getAttribute("aria-label")).toBe("Misses: 1 of 3");
    cleanup();
    expect(show("closing-answering").container.querySelector("[aria-label^=Misses]")).toBeNull();
  });

  it("the round's end: every answer, the ones nobody gave quieter, and no strip", () => {
    const { container } = show("round-reveal");
    expect(container.querySelector("[data-stage]")).toBeNull();
    const rows = [...container.querySelectorAll("[data-found=all] li")];
    expect(rows).toHaveLength(7);
    expect(rows.filter((row) => row.className.includes("text-slate-300"))).toHaveLength(5);
    expect(container.querySelector("[data-latest]")).toBeNull();
  });

  it("the Tip-Off's result shows its two cards, not a list as well", () => {
    const { container } = show("tipoff-result");
    expect(container.querySelectorAll("[data-fx=card-answer]")).toHaveLength(2);
    expect(container.querySelector("[data-found]")).toBeNull();
  });

});

describe("a short screen, such as a phone on its side: no room for the Tip-Off's cards", () => {
  const onItsSide = async (game: GameNow) => {
    const tall = window.innerHeight;
    window.innerHeight = 393;
    const { container } = render(createElement(CrowdSourcedGame, props(game)));
    await act(async () => { window.dispatchEvent(new Event("resize")); });
    window.innerHeight = tall;
    return container.querySelector("[data-fx=headline]")!.textContent;
  };

  it("the line names the two, until their answers are being checked", async () => {
    expect(await onItsSide(devStates()["tipoff-watching"])).toContain("Casey vs. Big Mike");
    cleanup();
    expect(await onItsSide(devStates()["tipoff-checking"])).toContain("Checking…");
  });

  it("and says instead that the other team has gone quiet", async () => {
    const game = devStates()["tipoff-watching"];
    const seats = game.view.seats.map((s) => (s.team === "walk_ins" ? { ...s, here: false } : s));
    const view = { ...game.view, seats, board: { ...game.view.board!, answered: ["regulars" as const] } };
    expect(await onItsSide({ ...game, view, me: seatNow(view, "r2", [], null) })).toContain("Waiting for the other team to come back");
  });
});

describe("the typing screen (docs/crowd-sourced-typing-plan.md T1, T2, T5)", () => {
  const tall = window.innerHeight;
  afterEach(() => { window.innerHeight = tall; });
  const resize = (height: number) => act(async () => { window.innerHeight = height; window.dispatchEvent(new Event("resize")); });
  const typing = async (state: string, over: Record<string, unknown> = {}) => {
    window.innerHeight = 780;
    const { container } = show(state, over);
    await act(async () => (container.querySelector("form input") as HTMLInputElement).focus());
    await resize(424);
    return rowsOf(container);
  };
  const EVERYTHING_ELSE = "[data-fx=headline], [data-fx^=score-], [data-fx=pot], [data-found], [aria-label^=Misses], [data-stage]";
  /** What is read down the screen, as `order-*` puts it. */
  const order = (rows: HTMLElement) =>
    [...rows.children]
      .map((row, i) => ({ row, i, at: Number(/(?:^|\s|:)order-(\d)/.exec(row.className)?.[1] ?? 0) }))
      .sort((a, b) => a.at - b.at || a.i - b.i)
      .map(({ row }) => (row.matches("header") ? "clock" : row.matches("[data-fx=question]") ? "question" : row.querySelector("form") ? "box" : row.matches("[data-try-again], [role=status]:not(:empty)") ? "wrong" : row.matches("[aria-label=Ideas]") ? "ideas" : row.matches("[data-area]") ? "rest" : ""))
      .filter(Boolean);

  it.each(["tipoff-answering", "turn-answering", "turn-answering-ideas", "turn-retry", "turn-teammate", "steal-answering", "steal-teammate", "closing-answering"])("%s: the question, the clock, the box and ideas only", async (state) => {
    const rows = await typing(state);
    expect(rows.querySelector(EVERYTHING_ELSE)).toBeNull();
    expect(rows.querySelector("header [role=timer]")).toBeTruthy();
    expect(rows.querySelector("header [aria-label=Back]")).toBeTruthy();
    const ideas = /ideas|turn-teammate/.test(state) ? ["ideas"] : [];
    expect(order(rows)).toEqual(["clock", "question", "box", ...(state === "turn-retry" ? ["wrong"] : []), ...ideas, "rest"]);
  });

  it("what went wrong is under the box: why to try again, the connection, a message", async () => {
    expect((await typing("turn-retry")).querySelector("[data-try-again]")?.textContent).toBe("Already said. Try another.");
    cleanup();
    const rows = await typing("turn-answering-ideas", { offline: true, message: "Too late." });
    expect(order(rows)).toEqual(["clock", "question", "box", "wrong", "wrong", "ideas", "rest"]);
    expect(rows.textContent).toContain("Reconnecting");
  });

  it("a short screen with no keyboard, and a player with no box, keep whose turn it is", async () => {
    window.innerHeight = 393;
    const { container } = show("turn-answering");
    await resize(393);
    expect(rowsOf(container).hasAttribute("data-typing")).toBe(false);
    expect(container.querySelector("[data-fx=headline]")?.textContent).toContain("Your turn");
    cleanup();
    // The keyboard is still up when the turn passes to the other team.
    window.innerHeight = 780;
    const view = show("turn-answering");
    await act(async () => (view.container.querySelector("form input") as HTMLInputElement).focus());
    await resize(424);
    view.rerender(createElement(CrowdSourcedGame, props(devStates()["steal-waiting"])));
    expect(rowsOf(view.container).hasAttribute("data-typing")).toBe(false);
    expect(view.container.querySelector("[data-panel]")?.textContent).toContain("Tony is answering");
  });

  it("“Your turn!” is left out where it doesn't fit, and is there where it does", async () => {
    const rows = await typing("turn-answering");
    const sheet = () => rows.querySelector("[data-area] [data-fx=callout]") as HTMLElement;
    expect(sheet().hasAttribute("data-left-out")).toBe(false);
    cleanup();
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function get(this: HTMLElement) { return this.dataset.fx === "callout-title" ? 20 : 0; });
    const cramped = await typing("turn-answering");
    const left = cramped.querySelector("[data-area] [data-fx=callout]") as HTMLElement;
    expect(left.hasAttribute("data-left-out")).toBe(true);
    expect(left.className).toContain("data-[left-out]:invisible");
  });
});

describe("the keyboard's layout goes when the keyboard has (CR1.2, F8)", () => {
  const tall = window.innerHeight;
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); window.innerHeight = tall; });

  const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  const resize = (height: number) => act(async () => { window.innerHeight = height; window.dispatchEvent(new Event("resize")); });
  const typing = async () => {
    window.innerHeight = 780;
    const { container } = show("turn-answering");
    const box = container.querySelector("form input") as HTMLInputElement;
    const isFull = () => container.querySelector("[data-stage=strip]") !== null;
    expect(isFull()).toBe(true);
    await act(async () => box.focus());
    await resize(500);
    expect(isFull()).toBe(false);
    return { box, isFull };
  };

  it("split screen opened while typing: everything is back once the box is left", async () => {
    const { box, isFull } = await typing();
    await wait(5_000);
    expect(isFull()).toBe(false);
    await act(async () => box.blur());
    await wait(600);
    expect(isFull()).toBe(false);
    await wait(200);
    expect(isFull()).toBe(true);
    // And the keyboard is still noticed at this height.
    await act(async () => box.focus());
    await resize(380);
    expect(isFull()).toBe(false);
  });

  it("a keyboard that closes as usual: never the full screen in the short room", async () => {
    const { box, isFull } = await typing();
    await act(async () => box.blur());
    await wait(300);
    for (const height of [540, 580, 620]) {
      await resize(height);
      expect(isFull()).toBe(false);
      await wait(100);
    }
    await resize(780);
    expect(isFull()).toBe(true);
  });

  it("back in the box in time: nothing changes", async () => {
    const { box, isFull } = await typing();
    await act(async () => box.blur());
    await wait(400);
    await act(async () => box.focus());
    await wait(2_000);
    expect(isFull()).toBe(false);
  });
});
