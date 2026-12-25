// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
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
    expect(rowsOf(show("round-reveal-long").container).dataset.give).toBe("small chips strip name question status list");
  });

  it("comes back when there's room again", () => {
    let tall = 9_999;
    layOut({ width: 393, height: 793, tall: () => tall });
    const view = show("turn-answering");
    expect(rowsOf(view.container).dataset.give).toContain("list");
    tall = 500;
    view.rerender(createElement(CrowdSourcedGame, props(devStates()["turn-answering"])));
    expect(rowsOf(view.container).dataset.give).toBe("");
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
