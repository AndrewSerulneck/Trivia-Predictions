// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FaceKit } from "@/lib/faceFilters/faceKit";
import type { LivePictureInput } from "@/lib/socialShare/livePicture";
import type { StoryRenderSpec } from "@/lib/socialShare/contracts";
import { SELFIE_FILTER_ORDER } from "@/lib/socialShare/selfieFilters";
import { selfieFiltersFor } from "@/lib/socialShare/selfieFiltersFor";
import { buildStorySharePayload } from "@/lib/socialShare/storyPayloads";
import { STORY_SHARE_GAME_TYPES } from "@/lib/socialShare/shareGames";

// Funny filters in the share sheet (docs/funny-selfie-filters-plan.md F2). The tracker, camera and drawing are stand-ins;
// tests/browser/funny-selfie.mjs runs the real ones.

const mocks = vi.hoisted(() => ({
  openFaceKit: vi.fn(),
  captureFrame: vi.fn(),
  live: vi.fn(),
  photo: 0,
  venue: { name: "The Pour House", address: null, instagram: null, show: { name: true, address: true, instagram: true } },
}));
vi.mock("@/lib/faceFilters/faceKit", () => ({ openFaceKit: mocks.openFaceKit }));
vi.mock("@/lib/socialShare/platform/webStoryPlatform", () => ({
  webStoryPlatform: {
    captureFrame: mocks.captureFrame,
    requestCameraSession: async () => ({ stream: { getVideoTracks: () => [], getTracks: () => [] }, facing: "user", usedFallback: false, stop: () => undefined }),
    hasSecondCamera: async () => false,
    detectCapabilities: () => ({}),
    getExternalAppOptions: () => [],
    canShareFile: () => true,
  },
}));
vi.mock("@/lib/socialShare/livePicture", () => ({ startLivePicture: mocks.live }));
vi.mock("@/lib/socialShare/storyCanvas", async (original) => ({
  ...(await original<typeof import("@/lib/socialShare/storyCanvas")>()),
  snapshotStorySource: () => ({ photo: (mocks.photo += 1) }),
}));
vi.mock("@/lib/socialShare/celebrationVideo", () => ({ canMakeCelebrationVideo: async () => false, encodeCelebrationVideo: vi.fn() }));
vi.mock("@/lib/nativeInstagramStories", () => ({ getInstagramStorySupport: async () => ({ picture: false, video: false }), NO_INSTAGRAM_STORY: { picture: false, video: false }, shareToInstagramStory: vi.fn() }));
vi.mock("@/lib/haptics", () => ({ haptic: vi.fn() }));
vi.mock("@/lib/scrollLock", () => ({ setScrollLock: vi.fn() }));
vi.mock("@/components/social-share/useShareVenue", () => ({ useShareVenue: () => ({ venue: mocks.venue, ready: true }) }));

const { StoryShareLauncher } = await import("@/components/social-share/StoryShareLauncher");

// Loaded on demand by the sheet; here first, so the fake clock has nothing real to wait for.
await import("@/lib/faceFilters/faceKit");

const result = (finalRank: number | null, finalPoints: number | null = 50) => buildStorySharePayload("live-trivia", { venueId: "v", userId: "u", username: "ace", finalRank, finalPoints });
const face = new Float32Array(478 * 3);
const artist = vi.fn(() => true);
const makeKit = (faces = [face]) => {
  const kit = {
    prepare: vi.fn(async () => undefined),
    live: vi.fn(),
    find: vi.fn(async (_photo: HTMLCanvasElement) => faces),
    stillArtist: vi.fn(() => artist),
    close: vi.fn(),
  };
  return kit satisfies FaceKit;
};

const flush = () => act(async () => void (await vi.advanceTimersByTimeAsync(0)));
const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const sheet = () => within(screen.getByRole("dialog"));
const looks = () => sheet().getAllByRole("radio").map(({ textContent }) => textContent);
const on = () => sheet().getAllByRole("radio").find((radio) => radio.getAttribute("aria-checked") === "true")?.textContent;
const choose = (name: string) => fireEvent.click(sheet().getByRole("radio", { name }));
const shutter = async () => {
  fireEvent.click(sheet().getByRole("button", { name: "Take the picture" }));
  await flush();
};
const liveNow = () => mocks.live.mock.calls.at(-1)![0] as LivePictureInput;
const drawn = () => mocks.captureFrame.mock.calls.map(([input]) => input as { source: unknown; spec: StoryRenderSpec; faceArtist: unknown });
const open = async (payload = result(1), filters = selfieFiltersFor(payload)) => {
  const view = render(createElement(StoryShareLauncher, { payload, filters }));
  fireEvent.click(screen.getByRole("button", { name: /^Take a/ }));
  await flush();
  // Opening the camera, then loading the module, take a few turns.
  for (let i = 0; i < 5; i += 1) await flush();
  return view;
};

beforeEach(() => {
  vi.useFakeTimers();
  mocks.openFaceKit.mockReset();
  mocks.live.mockReset().mockImplementation(({ onFirstFrame }: LivePictureInput) => {
    onFirstFrame?.();
    return () => undefined;
  });
  mocks.captureFrame.mockReset().mockResolvedValue(new Blob(["x"]));
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: () => undefined });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("who gets which filters", () => {
  const usual = [...SELFIE_FILTER_ORDER];
  it.each([
    ["1st", result(1), ["crown", "brainiac", "nerd", "genius", ...usual]],
    ["2nd", result(2), ["brainiac", "nerd", "genius", ...usual]],
    ["3rd", result(3), ["brainiac", "nerd", "genius", ...usual]],
    ["4th", result(4), ["dunce", "empty", ...usual]],
    ["12th", result(12), ["dunce", "empty", ...usual]],
    ["1st with no points", result(1, 0), ["dunce", "empty", ...usual]],
    ["no place", result(null), usual],
    ["no points known", result(1, null), usual],
  ])("%s", (_name, payload, order) => expect(selfieFiltersFor(payload)).toEqual(order));

  it("every other game keeps the usual three", () => {
    for (const gameType of STORY_SHARE_GAME_TYPES.filter((type) => type !== "live-trivia")) {
      expect(selfieFiltersFor({ gameType, finalRank: 1, finalPoints: 50 }), gameType).toBe(SELFIE_FILTER_ORDER);
    }
  });
});

describe("opening", () => {
  it("a winner starts on Crown, live as soon as the tracker is here", async () => {
    const kit = makeKit();
    let arrive: (kit: FaceKit) => void = () => undefined;
    mocks.openFaceKit.mockReturnValue(new Promise((resolve) => (arrive = resolve)));
    await open();
    expect(looks()).toEqual(["Crown", "Brainiac", "Nerd", "Mad Genius", "House Lights", "Champion Card", "Bar Print"]);
    expect(on()).toBe("Crown");
    expect([liveNow().spec.faceArt, liveNow().faceKit]).toEqual(["crown", null]);
    await act(async () => arrive(kit));
    expect(kit.prepare).toHaveBeenCalledWith("crown");
    expect(liveNow().faceKit).toBe(kit);
  });

  it("without funny filters nothing of the tracker is loaded", async () => {
    render(createElement(StoryShareLauncher, { payload: result(1) }));
    fireEvent.click(screen.getByRole("button", { name: /^Take a/ }));
    for (let i = 0; i < 5; i += 1) await flush();
    expect(looks()).toEqual(["House Lights", "Champion Card", "Bar Print"]);
    expect(liveNow().spec).not.toHaveProperty("faceArt");
    await shutter();
    expect(drawn()).toHaveLength(1);
    expect(mocks.openFaceKit).not.toHaveBeenCalled();
  });

  it("closing the sheet lets the tracker go, even one that arrives later", async () => {
    const kit = makeKit();
    mocks.openFaceKit.mockResolvedValue(kit);
    await open();
    fireEvent.click(sheet().getByRole("button", { name: "Close sharing" }));
    expect(kit.close).toHaveBeenCalledTimes(1);

    const late = makeKit();
    let arrive: (kit: FaceKit) => void = () => undefined;
    mocks.openFaceKit.mockReturnValue(new Promise((resolve) => (arrive = resolve)));
    cleanup();
    await open();
    fireEvent.click(sheet().getByRole("button", { name: "Close sharing" }));
    await act(async () => arrive(late));
    expect(late.close).toHaveBeenCalledTimes(1);
  });
});

describe("when the tracker can't help (G13)", () => {
  const usual = ["House Lights", "Champion Card", "Bar Print"];

  it("not possible on this phone: the usual three, no error", async () => {
    mocks.openFaceKit.mockRejectedValue(new Error("no"));
    await open();
    expect([looks(), on()]).toEqual([usual, "House Lights"]);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("not here in 8 s: House Lights; it is offered again later but never switched to", async () => {
    let arrive: (kit: FaceKit) => void = () => undefined;
    mocks.openFaceKit.mockReturnValue(new Promise((resolve) => (arrive = resolve)));
    await open();
    await pass(7900);
    expect(on()).toBe("Crown");
    await pass(200);
    expect([looks(), on()]).toEqual([usual, "House Lights"]);
    await act(async () => arrive(makeKit()));
    expect(looks()).toContain("Crown");
    expect(on()).toBe("House Lights");
  });

  it("a photo taken while it loads is drawn once it can be, or as House Lights after 8 s", async () => {
    mocks.openFaceKit.mockReturnValue(new Promise(() => undefined));
    await open();
    await shutter();
    expect(drawn()).toHaveLength(0);
    await pass(8000);
    expect(drawn()).toHaveLength(1);
    expect(drawn()[0].spec).not.toHaveProperty("faceArt");
  });

  it("too slow: the usual three for good", async () => {
    const kit = makeKit();
    mocks.openFaceKit.mockResolvedValue(kit);
    await open();
    await act(async () => liveNow().onFaceTrouble?.("slow"));
    expect([looks(), on()]).toEqual([usual, "House Lights"]);
    expect(kit.close).toHaveBeenCalled();
    expect(mocks.openFaceKit).toHaveBeenCalledTimes(1);
  });

  it("stopped: opened again once, then left alone", async () => {
    const [first, second] = [makeKit(), makeKit()];
    mocks.openFaceKit.mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    await open();
    await act(async () => liveNow().onFaceTrouble?.("stopped"));
    await flush();
    await flush();
    expect(first.close).toHaveBeenCalled();
    expect([on(), liveNow().faceKit]).toEqual(["Crown", second]);
    await act(async () => liveNow().onFaceTrouble?.("stopped"));
    expect(looks()).toEqual(usual);
    expect(mocks.openFaceKit).toHaveBeenCalledTimes(2);
  });
});

describe("the finished photo", () => {
  it("is searched once, whatever filters are tried on it; the next photo is searched again", async () => {
    const kit = makeKit();
    mocks.openFaceKit.mockResolvedValue(kit);
    await open();
    await shutter();
    expect(drawn().at(-1)).toMatchObject({ spec: { faceArt: "crown" }, faceArtist: artist });
    choose("Nerd");
    await flush();
    expect(drawn().at(-1)).toMatchObject({ spec: { faceArt: "nerd" }, faceArtist: artist });
    choose("Bar Print");
    await flush();
    expect(drawn().at(-1)).toMatchObject({ faceArtist: null });
    expect(drawn().at(-1)!.spec).not.toHaveProperty("faceArt");
    expect(kit.find).toHaveBeenCalledTimes(1);
    choose("Crown");
    fireEvent.click(sheet().getByRole("button", { name: "Retake" }));
    await flush();
    await shutter();
    // The first photo's points went with it.
    expect(kit.find).toHaveBeenCalledTimes(2);
    expect(kit.find.mock.calls[1][0]).not.toBe(kit.find.mock.calls[0][0]);
  });

  it("with nobody in it is House Lights and says so, until another filter is chosen", async () => {
    mocks.openFaceKit.mockResolvedValue(makeKit([]));
    await open();
    await shutter();
    await flush();
    expect(screen.getByText("No face found.")).toBeTruthy();
    const nobody = drawn().at(-1)!;
    choose("House Lights");
    await flush();
    expect(screen.queryByText("No face found.")).toBeNull();
    expect(nobody.spec).toEqual(drawn().at(-1)!.spec);
  });
});
