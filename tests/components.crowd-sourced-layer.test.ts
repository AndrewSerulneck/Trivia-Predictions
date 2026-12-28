// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { markTutorialSeen } from "@/lib/gameOnboarding";

// Where the game is drawn (docs/crowd-sourced-typing-plan.md T6): on the page, not in the wrapper, which cut off the answer
// box on iPhones; and still under the "away from the bar" cover. The wrapper and the cover are the real ones. Whether the
// box can be SEEN is only ever checked in pictures: npm run crowd-sourced:iphone.

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/crowd-sourced" }));
vi.mock("@/components/ui/PageShell", () => ({ PageShell: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/lib/analytics", () => ({ startGameSession: vi.fn(), endCurrentGameSession: vi.fn() }));
vi.mock("@/lib/geolocation", () => ({ getCurrentLocation: async () => ({ latitude: 1, longitude: 1, accuracy: 5 }) }));
vi.mock("@/components/crowd-sourced/CrowdSourcedScreens", async () => {
  const { useVenuePresence } = await import("@/components/venue/VenuePresenceBoundary");
  const Screens = () => {
    const { capturePresenceFailure } = useVenuePresence();
    return createElement(
      "div", null,
      createElement("input", { "aria-label": "Type your answer" }),
      createElement("button", { onClick: () => capturePresenceFailure({ code: "VENUE_OUT_OF_RANGE" }) }, "The server says I left"),
    );
  };
  return { CrowdSourcedScreens: Screens };
});

const { CrowdSourced } = await import("@/components/crowd-sourced/CrowdSourced");

const box = () => screen.getByLabelText<HTMLInputElement>("Type your answer");
const layer = () => document.querySelector<HTMLElement>("[data-crowd-sourced-layer]") as HTMLElement;
const settle = () => act(async () => void (await new Promise((done) => setTimeout(done, 20))));

const open = async () => {
  render(createElement(CrowdSourced, { initialCode: null }));
  await settle();
};

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("tp:user-id", "u1");
  window.localStorage.setItem("tp:venue-id", "v1");
  window.localStorage.setItem("tp:account-id", "a1");
  markTutorialSeen("crowd-sourced");
  // Back in the bar, as far as the server is concerned.
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("draws the game on the page, not inside the wrapper that clips it", async () => {
  await open();
  expect(document.querySelector("[data-venue-game-surface]")).toBeTruthy();
  expect(box().closest("[data-venue-game-surface], [data-venue-game-scroll], .tp-game-page")).toBeNull();
  expect(layer().parentElement).toBe(document.body);
  expect(layer().contains(box())).toBe(true);
  expect(layer().hasAttribute("inert")).toBe(false);
  expect(layer().className).not.toContain("invisible");
});

it("steps aside for the away-from-the-bar cover, and comes back with the typed words", async () => {
  await open();
  const typedIn = box();
  fireEvent.change(typedIn, { target: { value: "juggl" } });

  fireEvent.click(screen.getByText("The server says I left"));
  const cover = screen.getByRole("dialog");
  expect(layer().contains(cover)).toBe(false);
  expect(layer().hasAttribute("inert")).toBe(true);
  expect(layer().className).toContain("invisible");

  fireEvent.click(cover.querySelector("button") as HTMLElement);
  await settle();
  expect(layer().hasAttribute("inert")).toBe(false);
  expect(layer().className).not.toContain("invisible");
  expect(box()).toBe(typedIn);
  expect(box().value).toBe("juggl");
});
