// @vitest-environment jsdom
// docs/tv-logo-reveal-plan.md Phase 2: the web logo reveal plays whole or not at all and never stays up, and the display
// tells the TV app when it has something to show.
import { createElement } from "react";
import { act, cleanup, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  REVEAL_CHIME_AT_MS,
  REVEAL_HARD_STOP_MS,
  REVEAL_MIN_MS,
  REVEAL_SKIP_FADE_MS,
  REVEAL_START_TIMEOUT_MS,
  REVEAL_STILL_FADE_MS,
  REVEAL_STILL_MS,
  REVEAL_TRACKS,
} from "@/components/venue-screen/logoRevealTimeline";
import { TvConnectScreen } from "@/components/venue-screen/TvConnectScreen";
import { TvDemo } from "@/components/venue-screen/TvDemo";
import { TvLogoReveal } from "@/components/venue-screen/TvLogoReveal";
import { useTvScreenReady } from "@/components/venue-screen/useTvScreenReady";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }) }));

type Fake = { frames: Keyframe[]; options: KeyframeAnimationOptions; onfinish: (() => void) | null };

let animations: Fake[] = [];
let decode: () => Promise<void> = () => Promise.resolve();
const play = vi.fn(() => Promise.resolve());
const pause = vi.fn();
const onDone = vi.fn();

const advance = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};
const mount = async () => {
  const view = render(createElement(TvLogoReveal, { onDone }));
  await advance(0);
  return view;
};
const exit = () => animations.find((animation) => animation.options.delay === REVEAL_MIN_MS);

beforeEach(() => {
  vi.useFakeTimers();
  animations = [];
  decode = () => Promise.resolve();
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    value: (frames: Keyframe[], options: KeyframeAnimationOptions) => {
      const animation: Fake = { frames, options, onfinish: null };
      animations.push(animation);
      return animation;
    },
  });
  Object.defineProperty(HTMLImageElement.prototype, "decode", { configurable: true, value: () => decode() });
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(play);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(pause);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  play.mockClear();
  pause.mockClear();
  onDone.mockClear();
  Reflect.deleteProperty(Element.prototype, "animate");
  Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
  Reflect.deleteProperty(window, "HightopTV");
  window.localStorage.clear();
});

describe("TvLogoReveal", () => {
  it("starts every movement and the exit together once the pictures are ready, and ends with the exit", async () => {
    await mount();
    expect(animations).toHaveLength(REVEAL_TRACKS.length + 1);
    // The real exit is the failsafe now: the CSS one is off, so a slow load can't cut the reveal.
    expect(screen.getByTestId("tv-logo-reveal").style.animation).toContain("none");
    expect(onDone).not.toHaveBeenCalled();
    act(() => exit()?.onfinish?.());
    expect(onDone).toHaveBeenCalledOnce();
    await advance(REVEAL_HARD_STOP_MS * 2);
    expect(onDone).toHaveBeenCalledOnce();
  });

  it("ends by the hard stop even if the browser never finishes the exit", async () => {
    await mount();
    await advance(REVEAL_HARD_STOP_MS);
    expect(onDone).toHaveBeenCalledOnce();
  });

  it("rings on its cue, never earlier, and is silenced if the screen goes away first", async () => {
    const view = await mount();
    await advance(REVEAL_CHIME_AT_MS - 1);
    expect(play).not.toHaveBeenCalled();
    await advance(1);
    expect(play).toHaveBeenCalledOnce();
    view.unmount();
    expect(pause).toHaveBeenCalledOnce();
  });

  // A stalled main thread: the clock runs on while the cue's timer waits.
  it("drops a cue that runs late, so it never rings over the live screen", async () => {
    await mount();
    const now = performance.now.bind(performance);
    vi.spyOn(performance, "now").mockImplementation(() => now() + 1_000);
    await advance(REVEAL_CHIME_AT_MS);
    expect(play).not.toHaveBeenCalled();
  });

  const finishAfterCue = async (soundPosition: number) => {
    vi.spyOn(HTMLMediaElement.prototype, "currentTime", "get").mockReturnValue(soundPosition);
    const view = await mount();
    await advance(REVEAL_CHIME_AT_MS);
    act(() => exit()?.onfinish?.());
    view.unmount();
  };

  it("silences a chime that hadn't begun when the reveal ended", async () => {
    await finishAfterCue(0);
    expect(pause).toHaveBeenCalledOnce();
  });

  it("lets a sounding chime ring out after the reveal ends", async () => {
    await finishAfterCue(0.5);
    expect(pause).not.toHaveBeenCalled();
  });

  it("a browser that refuses sound still shows the whole reveal", async () => {
    play.mockImplementationOnce(() => Promise.reject(new DOMException("no", "NotAllowedError")));
    await mount();
    await advance(REVEAL_CHIME_AT_MS);
    expect(onDone).not.toHaveBeenCalled();
    act(() => exit()?.onfinish?.());
    expect(onDone).toHaveBeenCalledOnce();
  });

  it("skips, with nothing moved and no sound, when the pictures are late", async () => {
    let arrive: () => void = () => undefined;
    const late = new Promise<void>((resolve) => {
      arrive = resolve;
    });
    decode = () => late;
    await mount();
    await advance(REVEAL_START_TIMEOUT_MS);
    arrive();
    await advance(REVEAL_SKIP_FADE_MS + 20);
    expect(onDone).toHaveBeenCalledOnce();
    expect(animations).toHaveLength(0);
    expect(play).not.toHaveBeenCalled();
  });

  it("skips at once when a picture is missing", async () => {
    decode = () => Promise.reject(new Error("gone"));
    await mount();
    await advance(REVEAL_SKIP_FADE_MS + 20);
    expect(onDone).toHaveBeenCalledOnce();
    expect(animations).toHaveLength(0);
  });

  it("skips when the CSS failsafe has already begun to lift the cover", async () => {
    const real = window.getComputedStyle.bind(window);
    vi.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) => {
      const style = real(element, pseudo);
      return (element as HTMLElement).dataset?.testid === "tv-logo-reveal"
        ? ({ opacity: "0.6", visibility: "visible" } as CSSStyleDeclaration)
        : style;
    });
    await mount();
    await advance(REVEAL_SKIP_FADE_MS + 20);
    expect(onDone).toHaveBeenCalledOnce();
    expect(animations).toHaveLength(0);
  });

  it("reduced motion: a still, silent logo", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    await mount();
    expect(animations).toHaveLength(0);
    expect(screen.getByTestId("tv-logo-reveal").querySelector<HTMLElement>('[data-reveal="logo"]')?.style.opacity).toBe("1");
    await advance(REVEAL_STILL_MS + REVEAL_STILL_FADE_MS + 20);
    expect(onDone).toHaveBeenCalledOnce();
    expect(play).not.toHaveBeenCalled();
  });
});

describe("Try demo", () => {
  // Opening it isn't the app appearing (L1), and the new apps have their own logo.
  it("never plays the logo", async () => {
    render(createElement(TvDemo));
    await advance(0);
    expect(screen.getByTestId("tv-demo-tag")).toBeTruthy();
    expect(screen.queryByTestId("tv-logo-reveal")).toBeNull();
  });
});

describe("the ready signal", () => {
  const bridge = (venueId: string | null) => {
    const screenReady = vi.fn();
    Object.assign(window, { HightopTV: { getVenueId: () => venueId, screenReady } });
    return screenReady;
  };

  it("is sent once, after the content has painted, with no data", async () => {
    const screenReady = bridge(null);
    const hook = renderHook((ready: boolean) => useTvScreenReady(ready), { initialProps: false });
    await advance(100);
    expect(screenReady).not.toHaveBeenCalled();
    hook.rerender(true);
    expect(screenReady).not.toHaveBeenCalled();
    await advance(100);
    hook.rerender(true);
    await advance(100);
    expect(screenReady.mock.calls).toEqual([[]]);
  });

  it("does nothing in a browser or an older app, and survives a broken bridge", async () => {
    renderHook(() => useTvScreenReady(true));
    await advance(100);
    Object.assign(window, { HightopTV: { getVenueId: () => null } });
    renderHook(() => useTvScreenReady(true));
    await advance(100);
    Object.assign(window, {
      HightopTV: {
        screenReady: () => {
          throw new Error("gone");
        },
      },
    });
    renderHook(() => useTvScreenReady(true));
    await advance(100);
  });

  const connectScreen = async () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => undefined)));
    vi.stubGlobal("location", { ...window.location, pathname: "/tv-app", search: "", replace: vi.fn() });
    render(createElement(TvConnectScreen));
    await advance(200);
  };

  it("the Connect screen sends it", async () => {
    const screenReady = bridge(null);
    await connectScreen();
    expect(screenReady).toHaveBeenCalledOnce();
  });

  it("/tv-app never sends it while opening a remembered venue", async () => {
    const screenReady = bridge("venue-1");
    await connectScreen();
    expect(window.location.replace).toHaveBeenCalledOnce();
    expect(screenReady).not.toHaveBeenCalled();
  });
});
