// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { StoryRenderSpec } from "@/lib/socialShare/contracts";
import type { LivePictureInput } from "@/lib/socialShare/livePicture";

// The live filter over the camera (docs/instagram-growth-plan.md A-CR.1, F4): a slow filter must not leave the last one frozen on screen.

const mocks = vi.hoisted(() => ({ start: vi.fn((_input: LivePictureInput) => () => undefined) }));
vi.mock("@/lib/socialShare/livePicture", () => ({ startLivePicture: mocks.start }));

const { CameraViewport } = await import("@/components/social-share/CameraViewport");

const stream = {} as MediaStream;
const spec: StoryRenderSpec = { width: 1080, height: 1920, mirrorPreview: true, textBlocks: [] };
const liveView = () => ({ left: spec, right: null, covered: 0 });
const covered = () => document.querySelector("canvas")!.classList.contains("opacity-100");
const say = (shown: boolean) => act(() => mocks.start.mock.calls.at(-1)![0].onShown?.(shown));

beforeEach(() => {
  mocks.start.mockClear();
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("the plain camera shows until the picture is drawn, and again while a slow filter keeps it standing still", () => {
  const { rerender } = render(createElement(CameraViewport, { stream, state: "active", liveView }));
  expect(covered()).toBe(false);
  say(true);
  expect(covered()).toBe(true);
  say(false);
  expect(covered()).toBe(false);
  say(true);
  // Drawing goes on through a new filter: only a new camera, size or tracker starts it again.
  rerender(createElement(CameraViewport, { stream, state: "active", liveView }));
  expect(covered()).toBe(true);
  expect(mocks.start).toHaveBeenCalledTimes(1);
});
