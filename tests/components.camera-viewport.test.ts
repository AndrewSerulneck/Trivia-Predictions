// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StoryRenderSpec } from "@/lib/socialShare/contracts";
import type { LivePictureInput } from "@/lib/socialShare/livePicture";

// The live filter over the camera (docs/instagram-growth-plan.md A-CR.1, F4): a slow filter must not leave the last one frozen on screen.

const mocks = vi.hoisted(() => ({ start: vi.fn((_input: LivePictureInput) => () => undefined) }));
vi.mock("@/lib/socialShare/livePicture", () => ({ startLivePicture: mocks.start }));

const { CameraViewport } = await import("@/components/social-share/CameraViewport");

const stream = {} as MediaStream;
const filter = (): StoryRenderSpec => ({ width: 1080, height: 1920, mirrorPreview: true, textBlocks: [] });
const view = (livePicture: StoryRenderSpec) => createElement(CameraViewport, { stream, state: "active", livePicture });
const covered = () => document.querySelector("canvas")!.classList.contains("opacity-100");
const drawFirstFrame = () => act(() => mocks.start.mock.calls.at(-1)![0].onFirstFrame?.());
const pass = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
  mocks.start.mockClear();
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("a new filter", () => {
  it("that takes over half a second uncovers the camera until it is drawn", () => {
    const { rerender } = render(view(filter()));
    drawFirstFrame();
    expect(covered()).toBe(true);
    rerender(view(filter()));
    pass(499);
    expect(covered()).toBe(true);
    pass(1);
    expect(covered()).toBe(false);
    drawFirstFrame();
    expect(covered()).toBe(true);
  });

  it("that comes in time never uncovers it", () => {
    const { rerender } = render(view(filter()));
    drawFirstFrame();
    rerender(view(filter()));
    pass(300);
    drawFirstFrame();
    pass(5000);
    expect(covered()).toBe(true);
  });
});
