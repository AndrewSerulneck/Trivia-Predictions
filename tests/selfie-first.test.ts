// @vitest-environment jsdom
import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleNativeBackPress, resetNativeBackHandlersForTest } from "@/components/navigation/nativeBackButton";
import { flushAnalytics } from "@/lib/analytics";
import { chosenPhotoSize } from "@/lib/socialShare/chosenPhoto";
import type { StoryCameraFacing, StoryRenderSpec, StorySharePayload } from "@/lib/socialShare/contracts";
import { buildStorySharePayload } from "@/lib/socialShare/storyPayloads";

/**
 * The victory selfie comes first (docs/instagram-growth-plan.md A3): one tap opens the camera, and a player with no
 * camera, or who says no, always has a photo or a design to share. Pictures are drawn by stand-ins here; the real
 * camera, canvas and layout are checked by tests/browser/victory-selfie.mjs.
 */

const mocks = vi.hoisted(() => ({
  native: false,
  instagram: false,
  shareToInstagram: vi.fn(),
  requestCameraSession: vi.fn(),
  hasSecondCamera: vi.fn(async () => true),
  captureFrame: vi.fn(async (_input: { source: unknown; spec: unknown }) => new Blob(["selfie"], { type: "image/png" })),
  shareImage: vi.fn(async (_input: { blob: Blob }) => ({ status: "shared" as const, fallbackRecommended: false })),
  loadChosenPhoto: vi.fn(async (_file: Blob) => ({ photo: true }) as unknown as HTMLCanvasElement),
  snapshot: vi.fn(() => ({ frame: true }) as unknown as HTMLCanvasElement),
}));

vi.mock("@/lib/socialShare/platform/webStoryPlatform", () => ({
  webStoryPlatform: {
    renderDesign: async () => new Blob(["design"], { type: "image/png" }),
    captureFrame: mocks.captureFrame,
    requestCameraSession: mocks.requestCameraSession,
    hasSecondCamera: mocks.hasSecondCamera,
    createShareFile: ({ blob }: { blob: Blob }) => blob,
    canShareFile: () => true,
    shareImage: mocks.shareImage,
    saveImage: () => ({ status: "saved" as const }),
    detectCapabilities: () => ({}),
    getExternalAppOptions: () => [],
  },
}));
vi.mock("@/lib/socialShare/chosenPhoto", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/socialShare/chosenPhoto")>()),
  loadChosenPhoto: mocks.loadChosenPhoto,
}));
vi.mock("@/lib/socialShare/storyCanvas", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/socialShare/storyCanvas")>()),
  snapshotStorySource: mocks.snapshot,
}));
vi.mock("@/lib/socialShare/livePicture", () => ({ startLivePicture: () => () => undefined }));
vi.mock("@/lib/socialShare/celebrationVideo", () => ({ canMakeCelebrationVideo: async () => false, encodeCelebrationVideo: vi.fn() }));
vi.mock("@/lib/nativeApp", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/nativeApp")>()),
  isNativeApp: () => mocks.native,
}));
vi.mock("@/lib/nativeInstagramStories", () => ({
  getInstagramStorySupport: async () => ({ picture: mocks.instagram, video: false }),
  NO_INSTAGRAM_STORY: { picture: false, video: false },
  shareToInstagramStory: mocks.shareToInstagram,
}));
vi.mock("@/lib/copyText", () => ({ copyText: async () => true }));
vi.mock("@/lib/haptics", () => ({ haptic: vi.fn() }));
vi.mock("@/lib/scrollLock", () => ({ setScrollLock: vi.fn() }));
vi.mock("@/components/social-share/useShareVenue", () => ({
  useShareVenue: () => ({
    venue: { name: "The Pour House", address: null, instagram: "thepourhouse", show: { name: true, address: true, instagram: true } },
    ready: true,
  }),
}));

import { scrollLikeABrowser } from "./helpers/filterTray";

const { StoryShareLauncher } = await import("@/components/social-share/StoryShareLauncher");

const root = path.resolve(__dirname, "..");
const read = (file: string): string => fs.readFileSync(path.join(root, file), "utf8");

const payload = (overrides: Partial<StorySharePayload> = {}): StorySharePayload => ({
  ...buildStorySharePayload("live-trivia", { venueId: "venue-1", userId: "user-1", username: "ace", finalRank: 1, finalPoints: 120 }),
  ...overrides,
});

type Track = EventTarget & { readyState: string; stop: () => void };
let tracks: Track[];
const openCamera = (facing: StoryCameraFacing) => {
  const track = Object.assign(new EventTarget(), { readyState: "live", stop: vi.fn() }) as Track;
  tracks.push(track);
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] } as unknown as MediaStream;
  return { stream, constraints: {}, usedFallback: false, facing, stop: () => track.stop() };
};
const cameraError = (code: string) => Object.assign(new Error(code), { code });

// The win screen's own buttons stay under the open sheet, so look inside the sheet while there is one.
const here = () => within(screen.queryByRole("dialog") ?? document.body);
const named = (name: string | RegExp) => here().getByRole("button", { name });
const maybe = (name: string | RegExp) => here().queryByRole("button", { name });
const tap = (name: string | RegExp) => fireEvent.click(named(name));
const settle = async (ms = 0) => act(async () => new Promise((resolve) => setTimeout(resolve, ms)));
const filterOn = () => screen.getAllByRole("radio").find((radio) => radio.getAttribute("aria-checked") === "true")?.textContent;
const openSelfie = async (overrides: Partial<StorySharePayload> = {}) => {
  const view = render(createElement(StoryShareLauncher, { payload: payload(overrides) }));
  tap(/Take a/);
  await settle();
  return view;
};
const takeSelfie = async () => {
  tap("Take the picture");
  await waitFor(() => expect(named("Instagram Story").hasAttribute("disabled")).toBe(false));
};
const pickPhoto = async () => {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
  fireEvent.change(input, { target: { files: [new File(["secret-pixels"], "Grandma at the beach.jpg", { type: "image/jpeg" })] } });
  await settle();
};
const back = () => act(() => handleNativeBackPress(false, { goBack: vi.fn(), minimize: vi.fn() }));

type SentEvent = Record<string, unknown> & { type: string; pictureKind?: string };
const events = (): SentEvent[] => JSON.parse(window.sessionStorage.getItem("tp:analytics-queue:v1") ?? "[]") as SentEvent[];
const kinds = () => events().map((event) => [event.type, event.pictureKind]);

const fetchSpy = vi.fn(async (_url: unknown, _init?: RequestInit) => new Response("{}"));
const beaconSpy = vi.fn((_url: string, _body?: unknown) => true);
const xhrSpy = vi.fn();

beforeEach(() => {
  tracks = [];
  mocks.native = false;
  mocks.instagram = false;
  mocks.requestCameraSession.mockReset().mockImplementation(async (facing: StoryCameraFacing) => openCamera(facing));
  mocks.hasSecondCamera.mockReset().mockResolvedValue(true);
  mocks.captureFrame.mockReset().mockResolvedValue(new Blob(["selfie"], { type: "image/png" }));
  mocks.shareImage.mockClear();
  mocks.snapshot.mockReset().mockImplementation(() => ({ frame: true }) as unknown as HTMLCanvasElement);
  mocks.loadChosenPhoto.mockReset().mockImplementation(async () => ({ photo: true }) as unknown as HTMLCanvasElement);
  window.sessionStorage.clear();
  window.localStorage.clear();
  scrollLikeABrowser();
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  vi.spyOn(XMLHttpRequest.prototype, "send").mockImplementation(xhrSpy);
  let count = 0;
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => `blob:${(count += 1)}`, revokeObjectURL: () => undefined }));
  vi.stubGlobal("fetch", fetchSpy);
  Object.defineProperty(navigator, "sendBeacon", { value: beaconSpy, configurable: true });
  [fetchSpy, beaconSpy, xhrSpy].forEach((spy) => spy.mockClear());
});
afterEach(() => {
  cleanup();
  resetNativeBackHandlersForTest();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the win screen", () => {
  it("offers the selfie first and a design second, and touches the camera only after a tap", async () => {
    render(createElement(StoryShareLauncher, { payload: payload() }));
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["Take a victory selfie", "Design a victory post"]);
    await settle();
    expect(mocks.requestCameraSession).not.toHaveBeenCalled();
  });

  it.each([
    [{ finalRank: 1, isChampion: true }, "Take a victory selfie"],
    [{ finalRank: null, isChampion: true }, "Take a victory selfie"],
    [{ finalRank: 3, isChampion: false }, "Take a victory selfie"],
    [{ finalRank: 12, isChampion: false }, "Take a selfie"],
    [{ finalRank: null, isChampion: false }, "Take a selfie"],
  ])("%o says “%s”", (result, label) => {
    render(createElement(StoryShareLauncher, { payload: payload(result) }));
    expect(maybe(label)).not.toBeNull();
  });

  it("The design button never asks for the camera", async () => {
    render(createElement(StoryShareLauncher, { payload: payload() }));
    tap("Design a victory post");
    await waitFor(() => expect(named("Instagram Story").hasAttribute("disabled")).toBe(false));
    expect(mocks.requestCameraSession).not.toHaveBeenCalled();
    expect(kinds()).toEqual([["story_share_opened", "design"]]);
  });
});

describe("the camera", () => {
  it("opens with the tap, takes the picture, and shares that picture", async () => {
    await openSelfie();
    expect(mocks.requestCameraSession).toHaveBeenCalledTimes(1);
    expect(mocks.requestCameraSession).toHaveBeenCalledWith("user", expect.any(AbortSignal));
    expect(maybe("Instagram Story")).toBeNull();
    await takeSelfie();
    tap("Instagram Story");
    await waitFor(() => expect(mocks.shareImage).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("Copied @thepourhouse and the link. Pick Instagram, then Story, and paste to tag them.")).toBeTruthy();
    expect(kinds()).toEqual([
      ["story_share_opened", "selfie"],
      ["story_camera_permission_result", "selfie"],
      ["story_capture_completed", "selfie"],
      ["story_share_attempted", "selfie"],
      ["story_share_completed", "selfie"],
    ]);
  });

  it("closing the sheet turns the camera off, even when permission is given afterwards", async () => {
    await openSelfie();
    tap("Close sharing");
    expect(tracks[0].stop).toHaveBeenCalled();

    let answer: (session: ReturnType<typeof openCamera>) => void = () => undefined;
    mocks.requestCameraSession.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    tap("Take a victory selfie");
    await settle();
    tap("Close sharing");
    await act(async () => answer(openCamera("user")));
    expect(tracks[1].stop).toHaveBeenCalled();
  });

  it("filters: a tap, an arrow key or a sideways swipe; it stops at both ends, and an up-and-down swipe scrolls", async () => {
    await openSelfie();
    expect(filterOn()).toBe("House Lights");
    const stage = screen.getByRole("region", { name: "Story camera preview" }).parentElement!;
    const swipe = (dx: number, dy: number) => {
      fireEvent.pointerDown(stage, { clientX: 200, clientY: 200, isPrimary: true });
      fireEvent.pointerUp(stage, { clientX: 200 + dx, clientY: 200 + dy, isPrimary: true });
    };
    swipe(80, 5);
    expect(filterOn()).toBe("House Lights");
    swipe(-80, 5);
    expect(filterOn()).toBe("Champion Card");
    swipe(50, 200);
    swipe(-10, 0);
    expect(filterOn()).toBe("Champion Card");
    fireEvent.click(screen.getByRole("radio", { name: "Bar Print" }));
    swipe(-80, 5);
    expect(filterOn()).toBe("Bar Print");
    fireEvent.keyDown(screen.getByRole("radiogroup"), { key: "ArrowLeft" });
    expect(filterOn()).toBe("Champion Card");
    expect(document.activeElement?.textContent).toBe("Champion Card");
  });

  it("a new filter or size redraws the same photo, and the old picture can't be shared meanwhile", async () => {
    await openSelfie();
    await takeSelfie();
    const [first] = mocks.captureFrame.mock.calls[0] as [{ source: unknown; spec: StoryRenderSpec }];
    let finish: (blob: Blob) => void = () => undefined;
    mocks.captureFrame.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    fireEvent.click(screen.getByRole("radio", { name: "Champion Card" }));
    await settle();
    expect(named("Instagram Story").hasAttribute("disabled")).toBe(true);
    await act(async () => finish(new Blob(["champion"], { type: "image/png" })));
    expect(named("Instagram Story").hasAttribute("disabled")).toBe(false);
    tap("Post");
    await settle();
    const [last] = mocks.captureFrame.mock.calls.at(-1) as [{ source: unknown; spec: StoryRenderSpec }];
    expect(last.source).toBe(first.source);
    expect([first.spec.height, last.spec.height]).toEqual([1920, 1350]);
    expect(mocks.snapshot).toHaveBeenCalledTimes(1);
    // One photo, however often it was redrawn.
    expect(events().filter((event) => event.type === "story_capture_completed")).toHaveLength(1);
  });

  describe("while the row of filters moves (R6)", () => {
    const row = () => screen.getByRole("radiogroup");
    /** A flick, part of the way: the browser goes on moving the row after the finger has left. */
    const flick = (places: number) => act(() => {
      fireEvent.pointerDown(row());
      row().scrollLeft = places * 72;
      fireEvent.scroll(row());
    });
    const canSend = () => !named("Instagram Story").hasAttribute("disabled");

    it("the last picture can't be shared under another filter's name", async () => {
      await openSelfie();
      await takeSelfie();
      flick(0.3);
      expect([filterOn(), canSend()]).toEqual(["House Lights", true]);
      flick(1.8);
      expect([filterOn(), canSend()]).toEqual(["Bar Print", false]);
      tap("Instagram Story");
      await settle();
      expect(mocks.shareImage).not.toHaveBeenCalled();
      // Back where it was: the picture was right all along.
      flick(0.1);
      expect([filterOn(), canSend()]).toEqual(["House Lights", true]);
      flick(2);
      await settle(200);
      expect([filterOn(), canSend()]).toEqual(["Bar Print", true]);
      tap("Instagram Story");
      await waitFor(() => expect(mocks.shareImage).toHaveBeenCalledTimes(1));
    });

    it("nor from the panel that opens when sharing fails", async () => {
      mocks.shareImage.mockResolvedValueOnce({ status: "failed", fallbackRecommended: true, reason: "test" } as never);
      await openSelfie();
      await takeSelfie();
      tap("More");
      await waitFor(() => expect(maybe("Try share sheet")).not.toBeNull());
      flick(1.8);
      expect(named("Try share sheet").hasAttribute("disabled")).toBe(true);
      await settle();
      expect(named("Save image").hasAttribute("disabled")).toBe(true);
    });

    it.each(["the share sheet", "Instagram, straight from the app"])("a row still moving when the share opens goes back, and the picture stays: %s", async (way) => {
      let finish: () => void = () => undefined;
      const direct = way !== "the share sheet";
      mocks.native = mocks.instagram = direct;
      if (direct) mocks.shareToInstagram.mockImplementationOnce(() => new Promise((resolve) => (finish = () => resolve("opened"))));
      else mocks.shareImage.mockImplementationOnce(() => new Promise((resolve) => (finish = () => resolve({ status: "shared", fallbackRecommended: false } as never))));
      await openSelfie();
      await takeSelfie();
      const drawn = mocks.captureFrame.mock.calls.length;
      flick(0.3);
      tap("Instagram Story");
      await settle();
      expect(direct ? mocks.shareToInstagram : mocks.shareImage).toHaveBeenCalledTimes(1);
      flick(1.8);
      expect(filterOn()).toBe("House Lights");
      await settle(200);
      expect([filterOn(), row().scrollLeft]).toEqual(["House Lights", 0]);
      await act(async () => finish());
      await settle(200);
      expect([filterOn(), mocks.captureFrame.mock.calls.length, canSend()]).toEqual(["House Lights", drawn, true]);
    });

    it("a finger on the picture when the share opens: the row goes back, and swiping works afterwards", async () => {
      let finish: () => void = () => undefined;
      mocks.shareImage.mockImplementationOnce(() => new Promise((resolve) => (finish = () => resolve({ status: "shared", fallbackRecommended: false } as never))));
      await openSelfie();
      await takeSelfie();
      const stage = screen.getByRole("region", { name: "Story camera preview" }).parentElement!;
      Object.defineProperty(stage, "clientWidth", { value: 360, configurable: true });
      const at = (clientX: number) => ({ clientX, clientY: 200, pointerId: 1, isPrimary: true });
      fireEvent.pointerDown(stage, at(300));
      fireEvent.pointerMove(stage, at(210));
      expect(row().scrollLeft).toBe(18);
      tap("Instagram Story");
      await settle(200);
      fireEvent.pointerUp(stage, at(210));
      expect([filterOn(), row().scrollLeft, row().dataset.dragged]).toEqual(["House Lights", 0, undefined]);
      await act(async () => finish());
      flick(1);
      await settle(200);
      expect(filterOn()).toBe("Champion Card");
    });
  });

  it("Retake goes back to the live camera; it doesn't shoot at once or ask again", async () => {
    await openSelfie();
    await takeSelfie();
    tap("Retake");
    expect(named("Take the picture")).toBeTruthy();
    expect(mocks.snapshot).toHaveBeenCalledTimes(1);
    expect(mocks.requestCameraSession).toHaveBeenCalledTimes(1);
  });

  it("Retake reopens a camera the phone ended behind the picture", async () => {
    await openSelfie();
    await takeSelfie();
    tracks[0].readyState = "ended";
    tap("Retake");
    await settle();
    expect(mocks.requestCameraSession).toHaveBeenCalledTimes(2);
    expect(named("Take the picture").hasAttribute("disabled")).toBe(false);
  });

  it("Retake reopens a camera whose end the page heard about while the picture covered it", async () => {
    await openSelfie();
    await takeSelfie();
    tracks[0].readyState = "ended";
    act(() => void tracks[0].dispatchEvent(new Event("ended")));
    tap("Retake");
    await settle();
    expect(mocks.requestCameraSession).toHaveBeenCalledTimes(2);
    expect(named("Take the picture").hasAttribute("disabled")).toBe(false);
  });

  it("flips to the back camera and back; a camera that won't open returns to the one that did", async () => {
    await openSelfie();
    tap("Flip camera");
    await settle();
    expect(mocks.requestCameraSession).toHaveBeenLastCalledWith("environment", expect.any(AbortSignal));
    expect(tracks[0].stop).toHaveBeenCalled();
    mocks.requestCameraSession.mockRejectedValueOnce(cameraError("unknown"));
    tap("Flip camera");
    await settle();
    expect(mocks.requestCameraSession.mock.calls.map(([facing]) => facing)).toEqual(["user", "environment", "user", "environment"]);
    expect(named("Take the picture").hasAttribute("disabled")).toBe(false);
    // Flipping isn't a new answer to the permission question.
    expect(events().filter((event) => event.type === "story_camera_permission_result")).toHaveLength(1);
  });

  it("no Flip on a phone or laptop with one camera", async () => {
    mocks.hasSecondCamera.mockResolvedValue(false);
    await openSelfie();
    expect(maybe("Flip camera")).toBeNull();
  });

  it("a camera with no picture yet says so and stays open", async () => {
    mocks.snapshot.mockImplementation(() => {
      throw new Error("no frame");
    });
    await openSelfie();
    tap("Take the picture");
    expect(screen.getByRole("alert").textContent).toBe("That didn't work. Try again.");
    expect(named("Take the picture")).toBeTruthy();
  });
});

describe("the timer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  const pass = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms));
  const openWithTimer = async () => {
    render(createElement(StoryShareLauncher, { payload: payload() }));
    tap("Take a victory selfie");
    await pass(0);
    tap("Timer, 3 sec");
    tap("Take the picture");
  };

  it("counts 3, 2, 1, then shoots once", async () => {
    await openWithTimer();
    for (const count of ["3", "2", "1"]) {
      expect(screen.getByRole("timer").textContent).toBe(count);
      expect(mocks.snapshot).not.toHaveBeenCalled();
      await pass(1000);
    }
    expect(screen.queryByRole("timer")).toBeNull();
    expect(mocks.snapshot).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["the shutter again", () => tap("Stop the timer")],
    ["Design a post", () => tap("Design a post")],
    ["closing", () => tap("Close sharing")],
    ["choosing a photo", () => tap("Choose a photo")],
  ])("%s stops it", async (_name, stop) => {
    await openWithTimer();
    await pass(1000);
    stop();
    await pass(5000);
    expect(mocks.snapshot).not.toHaveBeenCalled();
  });
});

describe("no camera is never a dead end (I5)", () => {
  it.each([
    ["permission-denied", "Camera is off", "denied", true],
    ["no-camera", "No camera here", "unknown", false],
    ["unsupported-browser", "No camera here", "unsupported", false],
    ["insecure-context", "No camera here", "unsupported", false],
    ["unknown", "Camera didn't open", "unknown", true],
  ])("%s: “%s”, with a photo or a design one tap away", async (code, title, permissionState, canRetry) => {
    mocks.requestCameraSession.mockRejectedValue(cameraError(code));
    await openSelfie();
    expect(screen.getByRole("alert").textContent).toBe(title);
    expect(maybe("Take the picture")).toBeNull();
    expect(maybe("Try again") !== null).toBe(canRetry);
    expect(events().at(-1)).toMatchObject({ type: "story_camera_permission_result", permissionState, cameraErrorCode: code });

    await pickPhoto();
    await waitFor(() => expect(named("Instagram Story").hasAttribute("disabled")).toBe(false));
    tap("Design a post");
    await waitFor(() => expect(named("Instagram Story").hasAttribute("disabled")).toBe(false));
  });

  it("Try again opens the camera once it is allowed", async () => {
    mocks.requestCameraSession.mockRejectedValueOnce(cameraError("permission-denied"));
    await openSelfie();
    tap("Try again");
    await settle();
    expect(named("Take the picture").hasAttribute("disabled")).toBe(false);
  });

  it("while the phone is still asking, a photo and a design already work", async () => {
    mocks.requestCameraSession.mockImplementation(() => new Promise(() => undefined));
    await openSelfie();
    expect(named("Take the picture").hasAttribute("disabled")).toBe(true);
    expect(named("Choose a photo").hasAttribute("disabled")).toBe(false);
    expect(named("Design a post").hasAttribute("disabled")).toBe(false);
  });

  it("a camera another app takes away leaves the same way on", async () => {
    await openSelfie();
    act(() => void tracks[0].dispatchEvent(new Event("ended")));
    expect(screen.getByRole("alert").textContent).toBe("Camera didn't open");
    expect(named("Choose a photo")).toBeTruthy();
  });
});

describe("a photo from the phone", () => {
  it("takes the same filters, turns the camera off, and can be swapped", async () => {
    await openSelfie();
    fireEvent.click(screen.getByRole("radio", { name: "Bar Print" }));
    await pickPhoto();
    await waitFor(() => expect(named("Instagram Story").hasAttribute("disabled")).toBe(false));
    expect(tracks[0].stop).toHaveBeenCalled();
    expect(filterOn()).toBe("Bar Print");
    expect(maybe("Retake")).toBeNull();
    await pickPhoto();
    expect(mocks.loadChosenPhoto).toHaveBeenCalledTimes(2);
    expect(kinds().slice(-2)).toEqual([["story_capture_completed", "photo"], ["story_capture_completed", "photo"]]);
  });

  it("a file that isn't a picture says so; the camera stays", async () => {
    mocks.loadChosenPhoto.mockRejectedValue(new Error("not a picture"));
    await openSelfie();
    await pickPhoto();
    expect(screen.getByRole("alert").textContent).toBe("Couldn't open that photo. Try another.");
    expect(named("Take the picture").hasAttribute("disabled")).toBe(false);
  });

  it("a broken photo after a share says so, not the share's old “Copied…”; the last picture stays", async () => {
    await openSelfie();
    await takeSelfie();
    tap("Instagram Story");
    await screen.findByText(/^Copied @thepourhouse/);
    mocks.loadChosenPhoto.mockRejectedValue(new Error("not a picture"));
    await pickPhoto();
    expect(screen.getByRole("alert").textContent).toBe("Couldn't open that photo. Try another.");
    expect(named("Instagram Story").hasAttribute("disabled")).toBe(false);
    // The next share speaks again.
    tap("Instagram Story");
    expect(await screen.findByText(/^Copied @thepourhouse/)).toBeTruthy();
  });

  it("a slow photo doesn't replace what the player moved on to", async () => {
    let open: (canvas: HTMLCanvasElement) => void = () => undefined;
    mocks.loadChosenPhoto.mockImplementation(() => new Promise((resolve) => (open = resolve)));
    await openSelfie();
    await pickPhoto();
    tap("Design a post");
    await act(async () => open({ photo: true } as unknown as HTMLCanvasElement));
    expect(mocks.captureFrame).not.toHaveBeenCalled();
    expect(named("Take a selfie instead")).toBeTruthy();
  });

  it.each([
    ["opens", (settlePhoto: { open: (canvas: HTMLCanvasElement) => void }) => settlePhoto.open({ photo: true } as unknown as HTMLCanvasElement)],
    ["fails", (settlePhoto: { fail: (error: Error) => void }) => settlePhoto.fail(new Error("not a picture"))],
  ])("a selfie taken while a photo is opening stays when the photo %s", async (_name, finish) => {
    const photo = { open: (_canvas: HTMLCanvasElement): void => undefined, fail: (_error: Error): void => undefined };
    mocks.loadChosenPhoto.mockImplementation(() => new Promise((resolve, reject) => Object.assign(photo, { open: resolve, fail: reject })));
    await openSelfie();
    await pickPhoto();
    await takeSelfie();
    await act(async () => finish(photo));
    await settle();
    expect(maybe("Retake")).not.toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(mocks.captureFrame.mock.calls.at(-1)?.[0].source).toEqual({ frame: true });
  });

  it.each([
    [4032, 3024, 2560, 1920],
    [3024, 4032, 1440, 1920],
    [800, 600, 800, 600],
    [1080, 6000, 1080, 6000],
  ])("%i×%i is kept at %i×%i: enough to fill a Story, never enlarged", (width, height, keptWidth, keptHeight) => {
    expect(chosenPhotoSize(width, height)).toEqual({ width: keptWidth, height: keptHeight });
  });

  it("a panorama stays under what an iPhone's canvas takes", () => {
    const { width, height } = chosenPhotoSize(16000, 3800);
    expect(width * height).toBeLessThanOrEqual(8_010_000);
  });
});

describe("Back on Android steps back one thing at a time", () => {
  beforeEach(() => {
    mocks.native = true;
  });

  it("selfie → camera → closed", async () => {
    await openSelfie();
    await takeSelfie();
    back();
    expect(named("Take the picture")).toBeTruthy();
    back();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("a running timer stops first", async () => {
    await openSelfie();
    tap("Timer, 3 sec");
    tap("Take the picture");
    back();
    expect(screen.queryByRole("timer")).toBeNull();
    expect(named("Take the picture")).toBeTruthy();
  });

  it("the other way in: designs → camera → designs → closed", async () => {
    render(createElement(StoryShareLauncher, { payload: payload() }));
    tap("Design a victory post");
    await settle();
    tap("Take a selfie instead");
    await settle();
    await takeSelfie();
    back();
    back();
    expect(named("Take a selfie instead")).toBeTruthy();
    back();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("from the camera's Design a post, Back returns to the camera", async () => {
    await openSelfie();
    tap("Design a post");
    await settle();
    back();
    await settle();
    expect(named("Take the picture").hasAttribute("disabled")).toBe(false);
  });
});

describe("the photo never leaves the phone (I6)", () => {
  it("a selfie and a chosen photo, start to finish: only event records are sent, with nothing of the photo in them", async () => {
    await openSelfie();
    await takeSelfie();
    tap("Facebook");
    await waitFor(() => expect(mocks.shareImage).toHaveBeenCalledTimes(1));
    await settle();
    tap("Retake");
    await pickPhoto();
    await waitFor(() => expect(named("Facebook").hasAttribute("disabled")).toBe(false));
    tap("Facebook");
    await waitFor(() => expect(mocks.shareImage).toHaveBeenCalledTimes(2));
    await settle();
    await flushAnalytics();

    expect(xhrSpy).not.toHaveBeenCalled();
    const sent: Array<[unknown, unknown]> = [
      ...fetchSpy.mock.calls.map(([url, init]): [unknown, unknown] => [url, init?.body]),
      ...beaconSpy.mock.calls.map(([url, body]): [unknown, unknown] => [url, body]),
    ];
    // The control: the events did go out, so an empty list isn't what passes this test.
    expect(sent.length).toBeGreaterThan(0);
    for (const [url, body] of sent) {
      expect(String(url)).toBe("/api/analytics/events");
      expect(typeof body).toBe("string");
      expect(body).not.toMatch(/Grandma|secret-pixels|blob:|data:image/);
    }
  });

  it("nothing on the photo's way can send or store it", () => {
    const files = [
      ...fs.readdirSync(path.join(root, "components/social-share")).filter((file) => /^(Selfie|useSelfie|FilterTray|useFilterTray|useFaceKit|useStoryCamera|useShutter|CameraViewport|StoryCaptureModal|SharePicture)/.test(file)).map((file) => `components/social-share/${file}`),
      "lib/socialShare/chosenPhoto.ts",
      "lib/socialShare/cameraSession.ts",
      "lib/socialShare/livePicture.ts",
      "lib/socialShare/storyCanvas.ts",
    ];
    expect(files.length).toBeGreaterThan(9);
    for (const file of files) {
      expect(read(file), file).not.toMatch(/\bfetch\(|XMLHttpRequest|sendBeacon|supabase|localStorage|sessionStorage|indexedDB|FormData/);
    }
  });
});
