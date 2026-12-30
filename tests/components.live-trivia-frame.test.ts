// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

// The page keeps Live Trivia inside what the player can see (docs/live-trivia-phone-hierarchy-plan.md, Phase 1): the keyboard shrinks
// the frame, and never takes the box or its words away. Whether the box can be SEEN is only checked in pictures:
// npm run live-trivia:iphone.

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/trivia/live",
  useSearchParams: () => new URLSearchParams("venueId=v1"),
}));
vi.mock("@/lib/hooks/useScheduleUpdatedBroadcast", () => ({ useScheduleUpdatedFlash: () => false }));
vi.mock("@/components/animations/AnimationTriggerProvider", () => {
  const triggerAnimation = vi.fn();
  return { useAnimationTrigger: () => ({ triggerAnimation }) };
});

const { default: LiveTriviaPage } = await import("@/app/trivia/live/page");

const STATE = {
  isGameActive: true, scheduleId: "s1", totalRounds: 3, currentRound: 1, currentQuestionIndex: 4, activePhase: "answering", secondsRemaining: 42,
  activeQuestion: { questionId: "q1", question: "Who is on the $100 bill?", options: [] }, revealedAnswer: null, emceeAnnouncement: null,
};
const root = document.documentElement;
const full = window.innerHeight;
const box = () => screen.getByPlaceholderText<HTMLInputElement>("Type your answer...");
const resize = async (height: number) => {
  Object.defineProperty(window, "innerHeight", { value: height, configurable: true, writable: true });
  await act(async () => {
    window.dispatchEvent(new Event("resize"));
  });
};

const scrollIntoView = vi.fn();
beforeEach(() => {
  localStorage.setItem("tp:user-id", "u1");
  localStorage.setItem("tp:god-mode", "1");
  Element.prototype.scrollIntoView = scrollIntoView;
  vi.stubGlobal("fetch", vi.fn(async () => ({ json: async () => ({ ok: true, state: STATE }) })));
});
afterEach(async () => {
  cleanup();
  await resize(full);
  vi.unstubAllGlobals();
});

it("the keyboard shrinks the frame, and the box and its words stay", async () => {
  const view = render(createElement(LiveTriviaPage));
  fireEvent.click((await screen.findAllByRole("button", { name: "Join Live Trivia!" }))[0]);
  const input = await screen.findByPlaceholderText("Type your answer...");
  const frame = view.container.querySelector("main");
  // Fixed, so that the page behind it is too short for an iPhone to scroll. No level of its own: the "away from the bar" cover is above it.
  expect(frame?.className).toContain("fixed");
  expect(frame?.className).toContain("h-[var(--lt-height,100dvh)]");
  expect(frame?.className).not.toMatch(/(^|\s)z-/);
  expect(root.style.getPropertyValue("--lt-height")).toBe(`${full}px`);

  input.focus();
  fireEvent.change(input, { target: { value: "Frank" } });
  expect(scrollIntoView).not.toHaveBeenCalled();
  await resize(340);
  expect(root.style.getPropertyValue("--lt-height")).toBe("340px");
  expect(box()).toBe(input);
  expect(document.activeElement).toBe(input);
  expect(box().value).toBe("Frank");
  // The box and the button are brought above the keyboard, once.
  expect(scrollIntoView).toHaveBeenCalledTimes(1);

  await resize(full);
  expect(box()).toBe(input);
  expect(box().value).toBe("Frank");
  view.unmount();
  expect(root.style.getPropertyValue("--lt-height")).toBe("");
});
