// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CrowdSourcedGame } from "@/components/crowd-sourced/CrowdSourcedGame";
import { devStates } from "@/components/crowd-sourced/fx/devGames";
import { createRunner } from "@/components/crowd-sourced/fx/dom";
import type { Callout } from "@/lib/crowdSourced/callouts";
import type { GameNow } from "@/lib/crowdSourced/words";

// The banner on the screen (docs/crowd-sourced-phone-clarity-plan.md Phase 5). Which one is on is
// tests/lib.crowdSourced.callouts.test.ts; that it fits is `npm run crowd-sourced:screens`.

const forced = vi.hoisted(() => ({ callout: null as unknown }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/crowd-sourced" }));
vi.mock("@/lib/haptics", () => ({ haptic: vi.fn() }));
vi.mock("@/lib/crowdSourced/callouts", async (original) => {
  const real = await original<typeof import("@/lib/crowdSourced/callouts")>();
  return { ...real, calloutFor: (game: GameNow) => (forced.callout as Callout | null) ?? real.calloutFor(game) };
});

let animations: { target: string; frames: Keyframe[]; cancelled: boolean }[] = [];
let reduced = false;

beforeEach(() => {
  animations = [];
  reduced = false;
  forced.callout = null;
  Element.prototype.animate = function animate(this: Element, frames) {
    const record = { target: this.getAttribute("data-fx") ?? "", frames: frames as Keyframe[], cancelled: false };
    animations.push(record);
    return { cancel: () => { record.cancelled = true; } } as unknown as Animation;
  };
  window.matchMedia = ((query: string) => ({ matches: query.includes("reduced-motion") ? reduced : true, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

const noop = async () => null;
const at = (state: string): GameNow => {
  const { view, ...rest } = devStates()[state];
  return { ...rest, view: { ...view, deadlineAt: Date.now() + 5_000 } };
};
const element = (game: GameNow, moments: readonly string[], over: Record<string, unknown> = {}) =>
  createElement(CrowdSourcedGame, { game, moments, offsetMs: 0, offline: false, message: null, onBack: () => undefined, onSubmit: noop, onSuggest: noop, onRematch: noop, onLobby: () => undefined, ...over });
const slams = () => animations.filter((a) => a.target === "callout");
const banner = (el: HTMLElement) => el.querySelector<HTMLElement>("[data-callout]");

describe("a banner", () => {
  it("covers the middle only, takes no taps and isn't read out twice", () => {
    const { container } = render(element(at("third-miss-ours"), []));
    const el = banner(container)!;
    expect(el.textContent).toBe("You missed!Now the other team can steal this round’s points!");
    expect(el.parentElement?.hasAttribute("data-area")).toBe(true);
    expect(el.closest("[data-fx=question]")).toBeNull();
    expect(el.className).toContain("overflow-hidden");
    expect(el.className).toContain("pointer-events-none");
    expect(el.getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelector("[aria-live=polite]")?.textContent).toBe("You missed! Now the other team can steal this round’s points!");
  });

  it("lands once, however often the same screen arrives, and is there without landing for a phone that comes late", () => {
    const game = at("third-miss-ours");
    const moments = [game.view.moment];
    const view = render(element(game, moments));
    expect(slams()).toHaveLength(1);
    for (let i = 1; i <= 3; i += 1) view.rerender(element({ ...game, view: { ...game.view, version: game.view.version + i } }, moments));
    expect(slams()).toHaveLength(1);
    expect(slams()[0].cancelled).toBe(false);
    cleanup();
    animations = [];
    const late = render(element(game, []));
    expect(animations).toHaveLength(0);
    expect(banner(late.container)?.textContent).toContain("You missed!");
  });

  it("a tap ends the landing, and the banner stays", () => {
    const game = at("steal-won-ours");
    const { container } = render(element(game, [game.view.moment]));
    fireEvent.pointerDown(container.querySelector("[data-fx=question]")!);
    expect(slams()[0].cancelled).toBe(true);
    expect(banner(container)?.textContent).toContain("Stolen!");
  });

  it("Reduce Motion: it fades, with the same words, and nothing moves", () => {
    reduced = true;
    const game = at("third-miss-theirs");
    const { container } = render(element(game, [game.view.moment]));
    expect(slams()[0].frames).toEqual([{ opacity: 0 }, { opacity: 1 }]);
    expect(JSON.stringify(animations.map((a) => a.frames))).not.toContain("transform");
    expect(banner(container)?.textContent).toBe("They missed!Steal their 46 points!");
  });

  it("leaves the message that the connection is gone in sight", () => {
    const edge = (over: Record<string, unknown>) => banner(render(element(at("third-miss-ours"), [], over)).container)!.className.includes("safe-area");
    expect(edge({})).toBe(true);
    expect(edge({ offline: true })).toBe(false);
    expect(edge({ message: "Too late." })).toBe(false);
  });
});

describe("the first Closing Time, over the whole screen", () => {
  it("covers everything and takes the taps, so nothing hidden under it can be pressed", () => {
    const { container } = render(element(at("closing-intro"), []));
    const el = banner(container)!;
    expect(el.closest("[data-area]")).toBeNull();
    expect(el.className).toContain("inset-0");
    expect(el.className).not.toContain("pointer-events-none");
  });

  it("with the connection gone or a message, it keeps to the middle: the reason and Back stay in sight", () => {
    for (const over of [{ offline: true }, { message: "Too late." }]) {
      cleanup();
      const { container } = render(element(at("closing-intro"), [], over));
      const el = banner(container)!;
      expect(el.textContent).toContain("Closing Time!");
      expect(el.parentElement?.hasAttribute("data-area")).toBe(true);
      expect(el.className).toContain("pointer-events-none");
      const area = el.parentElement!;
      expect(area.contains(container.querySelector("header"))).toBe(false);
      expect(area.contains(container.querySelector("[role=status]"))).toBe(false);
    }
  });
});

describe("the team waiting out a Steal", () => {
  it("has the panel, who is answering and the clock; the team stealing has its box and no panel", () => {
    const { container } = render(element(at("steal-waiting"), []));
    expect(container.querySelector("[data-panel]")?.textContent).toBe("The other team is trying to steal your 46 pointsTony is answering");
    expect(container.querySelector("[role=timer]")).toBeTruthy();
    expect(container.querySelector("form")).toBeNull();
    for (const state of ["steal-answering", "steal-teammate"]) {
      cleanup();
      const { container: other } = render(element(at(state), []));
      expect(other.querySelector("[data-panel]")).toBeNull();
      expect(other.querySelector("form input")).toBeTruthy();
    }
  });

  it("also on a short screen, such as a phone on its side", async () => {
    const tall = window.innerHeight;
    window.innerHeight = 393;
    const { container } = render(element(at("steal-waiting"), []));
    await act(async () => { window.dispatchEvent(new Event("resize")); });
    const panel = container.querySelector("[data-panel]")!;
    expect(panel.textContent).toContain("Tony is answering");
    expect(panel.querySelector("[role=timer]")).toBeTruthy();
    window.innerHeight = tall;
  });
});

describe("a pop, over somebody who can type", () => {
  const pop: Callout = { key: "k", title: "Your turn!", body: "", tone: "accent", form: "pop" };

  it("the box takes a tap and typing at once, and tapping it ends the pop", () => {
    forced.callout = pop;
    const game = at("turn-answering");
    const { container } = render(element(game, [game.view.moment]));
    expect(slams()).toHaveLength(1);
    const input = container.querySelector<HTMLInputElement>("form input")!;
    expect(banner(container)!.contains(input)).toBe(false);
    fireEvent.pointerDown(input);
    act(() => input.focus());
    fireEvent.change(input, { target: { value: "Karaoke" } });
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe("Karaoke");
    expect(slams()[0].cancelled).toBe(true);
  });

  it("is out of sight at rest, so a late phone never sees it, and the line under it is", () => {
    forced.callout = pop;
    const { container } = render(element(at("turn-answering"), []));
    expect(animations).toHaveLength(0);
    expect(container.querySelector("[data-fx=callout]")?.className).toContain("opacity-0");
    expect(container.querySelector("[data-fx=headline]")?.closest(".opacity-0")).toBeNull();
  });

  it("lands, waits and shrinks into the line that goes on saying it; with Reduce Motion it only fades", () => {
    const root = document.createElement("div");
    root.innerHTML = '<div data-fx="callout"></div><p data-fx="headline"></p>';
    const box = (x: number, y: number, width: number, height: number) => () => ({ left: x, top: y, width, height }) as DOMRect;
    (root.children[0] as HTMLElement).getBoundingClientRect = box(0, 100, 400, 400);
    (root.children[1] as HTMLElement).getBoundingClientRect = box(100, 400, 200, 50);
    const cue = { kind: "pop", target: "callout", to: "headline", at: 0, over: 1_200 } as const;
    createRunner().run(root, [cue], false);
    const [first] = animations;
    expect(first.frames[0]).toMatchObject({ opacity: 0, transform: "scale(1.7)" });
    expect(first.frames[first.frames.length - 1]).toEqual({ opacity: 0, transform: "translate(0px, 125px) scale(0.500, 0.125)" });
    const offsets = first.frames.map((f) => f.offset).filter((o) => o !== undefined) as number[];
    expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
    createRunner().run(root, [cue], true);
    expect(JSON.stringify(animations[1].frames)).not.toContain("transform");
    expect(animations[1].frames.map((f) => f.opacity)).toEqual([0, 1, 1, 0]);
  });
});
