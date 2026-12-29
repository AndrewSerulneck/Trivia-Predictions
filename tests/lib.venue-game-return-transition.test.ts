// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { runVenueGameReturnTransition } from "@/lib/venueGameTransition";

// What shrinks into its card on Back (docs/crowd-sourced-typing-plan.md CR1.1). Crowd Sourced is drawn on the page, over an
// empty wrapper, so the layer is what has to move and the wrapper must not show behind it.

let animated: Array<{ element: HTMLElement; wrapperVisibility: string }>;

const wrapper = () => document.querySelector<HTMLElement>("[data-venue-game-surface]") as HTMLElement;

const add = (attribute: string): HTMLElement => {
  const element = document.createElement("div");
  element.setAttribute(attribute, "");
  element.getBoundingClientRect = () => new DOMRect(0, 0, 390, 844);
  element.animate = (() => {
    animated.push({ element, wrapperVisibility: wrapper().style.visibility });
    return { finished: Promise.resolve() };
  }) as unknown as HTMLElement["animate"];
  document.body.appendChild(element);
  return element;
};

beforeEach(() => {
  vi.useFakeTimers();
  animated = [];
  window.history.replaceState({}, "", "/crowd-sourced");
  window.sessionStorage.setItem(
    "tp:venue:card-viewport:v1",
    JSON.stringify({
      gameKey: "crowd-sourced",
      leftRatio: 0.05,
      topRatio: 0.3,
      widthRatio: 0.4,
      heightRatio: 0.25,
      borderRadiusPx: 22,
      capturedAt: Date.now(),
    }),
  );
});

afterEach(() => {
  document.body.innerHTML = "";
  window.sessionStorage.clear();
  vi.useRealTimers();
});

/** Back, then everything it leaves waiting: it goes on looking for the Venue Home card, which must end inside the test. */
const goBack = async () => {
  const done = runVenueGameReturnTransition({ gameKey: "crowd-sourced", navigate: vi.fn() });
  await vi.runAllTimersAsync();
  await done;
};

it("shrinks the Crowd Sourced layer, with the empty wrapper out of sight until it's done", async () => {
  add("data-venue-game-surface");
  const layer = add("data-crowd-sourced-layer");
  await goBack();
  expect(animated).toEqual([{ element: layer, wrapperVisibility: "hidden" }]);
  expect(wrapper().style.visibility).toBe("");
});

it("still shrinks the wrapper where there is no layer", async () => {
  const surface = add("data-venue-game-surface");
  await goBack();
  expect(animated).toEqual([{ element: surface, wrapperVisibility: "" }]);
});

it("leaves the wrapper and its cover showing while the game has stepped aside", async () => {
  const surface = add("data-venue-game-surface");
  add("data-crowd-sourced-layer").setAttribute("inert", "");
  await goBack();
  expect(animated).toEqual([{ element: surface, wrapperVisibility: "" }]);
});
