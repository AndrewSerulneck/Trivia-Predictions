// @vitest-environment jsdom
// docs/tv-app-smoothness-plan.md Phase 6: the remote menu responds at once. A press re-renders only the menu, the
// focus ring is drawn once per button and switched by opacity, a held arrow moves at most once a frame, and the stage
// drift and the effects canvas hold still while the menu covers the screen.
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VenueScreenClient } from "@/components/venue-screen/VenueScreenClient";
import { createFxEngine } from "@/components/venue-screen/fx/fxEngine";
import { createTwinkleField } from "@/components/venue-screen/fx/fxEmitters";
import { TV_VIEWS } from "@/lib/tvView";
import type { VenueScreenState } from "@/lib/venueScreen";

const counts = vi.hoisted(() => ({ screen: 0 }));

// The idle screen stands in for the whole game-screen subtree: it counts its renders.
vi.mock("@/components/venue-screen/IdleVenueScreen", () => ({
  IdleVenueScreen: () => {
    counts.screen += 1;
    return null;
  },
}));

const read = (rel: string) => readFileSync(path.join(process.cwd(), rel), "utf8");

const idle: VenueScreenState = {
  ok: true,
  mode: "idle",
  venue: { id: "venue-1", name: "Hightop Pub" },
  liveTrivia: null,
  categoryBlitz: null,
  idle: { nextLiveTrivia: null, sponsorSlots: [], pickEm: null, allTimeLeaderboard: null, prizes: null },
  updatedAt: 0,
};

const press = async (key: string, init: KeyboardEventInit = {}) => {
  await act(async () => {
    fireEvent.keyDown(window, { key, ...init });
    await vi.advanceTimersByTimeAsync(0);
  });
};

const advance = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};

const mount = async () => {
  render(createElement(VenueScreenClient, { venueId: "venue-1", initialState: idle, intro: false }));
  await advance(0);
};

const menu = () => screen.queryByTestId("tv-menu");
const focused = () => menu()?.querySelector('[data-focused="true"]')?.textContent;

describe("menu presses", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    counts.screen = 0;
    window.localStorage.clear();
    window.history.replaceState(null, "", "/venue/venue-1/screen");
    Object.defineProperty(window.navigator, "userAgent", {
      configurable: true,
      get: () => "Mozilla/5.0 (Linux; Android 9; AFTMM) AppleWebKit/537.36 Silk/130.0 Safari/537.36 HightopChallengeTV/1.1.1",
    });
    HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
    window.matchMedia ??= ((query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
    })) as unknown as typeof window.matchMedia;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(idle), { status: 200 })),
    );
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("opening the menu and moving its focus never re-render the game screen", async () => {
    await mount();
    const before = counts.screen;
    expect(before).toBeGreaterThan(0);
    await press("Enter");
    expect(menu()).not.toBeNull();
    for (const key of ["ArrowRight", "ArrowRight", "ArrowRight", "ArrowLeft", "ArrowDown", "ArrowDown", "ArrowRight", "ArrowUp", "ArrowUp"]) {
      await press(key);
    }
    expect(focused()).toContain("Crowd Sourced");
    // Back closes it: still no new render of the screen.
    await act(async () => {
      (window as unknown as { HightopTvRemote?: { back: () => boolean } }).HightopTvRemote?.back();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(menu()).toBeNull();
    expect(counts.screen).toBe(before);
  });

  it("each button draws its ring once; focus only switches the ring's opacity", async () => {
    await mount();
    await press("Enter");
    const buttons = Array.from(menu()?.querySelectorAll("button") ?? []);
    expect(buttons).toHaveLength(TV_VIEWS.length + 2);
    const ringOf = (button: Element) => button.querySelector<HTMLElement>('[data-testid="tv-menu-ring"]');
    for (const button of buttons) {
      expect(ringOf(button)).not.toBeNull();
      // The glow is never on the button itself, so a press never repaints a box-shadow.
      expect((button as HTMLElement).style.boxShadow).toBe("");
    }
    const lit = () => buttons.filter((button) => ringOf(button)?.style.opacity === "1").map((b) => b.textContent);
    expect(lit()).toEqual([expect.stringContaining("Auto")]);
    const autoRing = ringOf(buttons[0]);
    await press("ArrowRight");
    expect(lit()).toEqual([expect.stringContaining("Live Trivia")]);
    // Same element, only its opacity changed.
    expect(ringOf(buttons[0])).toBe(autoRing);
    expect(autoRing?.style.opacity).toBe("0");
  });

  it("a held arrow moves at most once a frame", async () => {
    await mount();
    await press("Enter");
    await press("ArrowRight");
    await press("ArrowRight", { repeat: true });
    await press("ArrowRight", { repeat: true });
    expect(focused()).toContain("Live Trivia");
    await advance(20);
    await press("ArrowRight", { repeat: true });
    expect(focused()).toContain("Crowd Sourced");
    // A fresh press always moves.
    await press("ArrowRight");
    expect(focused()).toContain("Pick 'Em");
  });

  it("closes by itself 20 s after the last press", async () => {
    await mount();
    await press("Enter");
    await advance(19_000);
    await press("ArrowRight");
    await advance(19_000);
    expect(menu()).not.toBeNull();
    await advance(1_000);
    expect(menu()).toBeNull();
  });
});

describe("the stage holds still under the menu", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("the display pauses the stage drift and the effects canvas while the menu or Change venue is up", () => {
    const client = read("components/venue-screen/VenueScreenClient.tsx");
    expect(client).toContain("const coveredByMenu = tvMenu.menuOpen || tvMenu.changeVenueOpen;");
    expect(client).toContain("<FxProvider armed={!introPlaying} paused={coveredByMenu}>");
    expect(client).toContain("paused={coveredByMenu || gameInPlay(state)} />");
    expect(read("components/venue-screen/fx/FxCanvas.tsx")).toContain("engine.pause(paused);");
  });

  it("a paused engine asks for no frames, and picks up again when resumed", () => {
    let frames = 0;
    vi.stubGlobal("window", {
      innerWidth: 1920,
      innerHeight: 1080,
      devicePixelRatio: 1,
      matchMedia: () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }),
      requestAnimationFrame: () => {
        frames += 1;
        return frames;
      },
      cancelAnimationFrame: () => undefined,
      setTimeout: () => 1,
      clearTimeout: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    });
    vi.stubGlobal("document", { hidden: false, addEventListener: () => undefined, removeEventListener: () => undefined });
    vi.stubGlobal("navigator", { hardwareConcurrency: 8 });
    const canvas = { width: 1, height: 1, style: {}, getContext: () => ({}) } as unknown as HTMLCanvasElement;

    const engine = createFxEngine();
    engine.attach(canvas);
    engine.pause(true);
    engine.startAmbient((density) => createTwinkleField({ area: { x: 0, y: 0, w: 100, h: 100 }, seed: 1, density }));
    expect(frames).toBe(0);
    engine.pause(false);
    expect(frames).toBe(1);
  });
});
