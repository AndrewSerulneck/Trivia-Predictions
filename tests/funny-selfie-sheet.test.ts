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

// Funny filters in the share sheet (docs/funny-selfie-filters-plan.md F2 and F4). The tracker, camera and drawing are stand-ins;
// tests/browser/funny-selfie.mjs runs the real ones.

const mocks = vi.hoisted(() => ({
  openFaceKit: vi.fn(),
  captureFrame: vi.fn(),
  live: vi.fn(),
  fetch: vi.fn(),
  record: vi.fn(),
  canMakeVideo: false,
  photo: 0,
  /** The camera stops, as when another app takes it. */
  endCamera: (): void => undefined,
  /** Width and height of the next photo taken. */
  size: [1080, 1920],
  venue: { name: "The Pour House", address: null, instagram: null, show: { name: true, address: true, instagram: true } },
}));
vi.mock("@/lib/faceFilters/faceKit", () => ({ openFaceKit: mocks.openFaceKit }));
vi.mock("@/lib/socialShare/platform/webStoryPlatform", () => ({
  webStoryPlatform: {
    captureFrame: mocks.captureFrame,
    requestCameraSession: async () => ({ stream: { getVideoTracks: () => [{ addEventListener: (_name: string, ended: () => void) => void (mocks.endCamera = ended) }], getTracks: () => [] }, facing: "user", usedFallback: false, stop: () => undefined }),
    hasSecondCamera: async () => false,
    detectCapabilities: () => ({}),
    getExternalAppOptions: () => [],
    canShareFile: () => true,
  },
}));
vi.mock("@/lib/socialShare/livePicture", () => ({ startLivePicture: mocks.live }));
vi.mock("@/lib/socialShare/storyCanvas", async (original) => ({
  ...(await original<typeof import("@/lib/socialShare/storyCanvas")>()),
  snapshotStorySource: () => ({ photo: (mocks.photo += 1), width: mocks.size[0], height: mocks.size[1] }),
}));
vi.mock("@/lib/socialShare/celebrationVideo", () => ({ canMakeCelebrationVideo: async () => mocks.canMakeVideo, encodeCelebrationVideo: vi.fn() }));
vi.mock("@/lib/socialShare/selfieClip", async (original) => ({
  ...(await original<typeof import("@/lib/socialShare/selfieClip")>()),
  loadClipMaker: async () => undefined,
  recordSelfieClip: mocks.record,
}));
vi.mock("@/lib/nativeInstagramStories", () => ({ getInstagramStorySupport: async () => ({ picture: false, video: false }), NO_INSTAGRAM_STORY: { picture: false, video: false }, shareToInstagramStory: vi.fn() }));
vi.mock("@/lib/socialShare/chosenPhoto", () => ({ loadChosenPhoto: async () => ({ photo: "chosen", width: 1080, height: 1920 }) }));
vi.mock("@/lib/haptics", () => ({ haptic: vi.fn() }));
vi.mock("@/lib/scrollLock", () => ({ setScrollLock: vi.fn() }));
vi.mock("@/components/social-share/useShareVenue", () => ({ useShareVenue: () => ({ venue: mocks.venue, ready: true }) }));

import { scrollLikeABrowser } from "./helpers/filterTray";

const { StoryShareLauncher } = await import("@/components/social-share/StoryShareLauncher");

// Loaded on demand by the sheet; here first, so the fake clock has nothing real to wait for.
await import("@/lib/faceFilters/faceKit");

const result = (finalRank: number | null, finalPoints: number | null = 50) => buildStorySharePayload("live-trivia", { venueId: "v", userId: "u", username: "ace", finalRank, finalPoints });
/** Somebody whose face is around `x`, `y` in the photo. */
const faceAt = (x: number, y: number) => new Float32Array(478 * 3).map((_, i) => (i % 3 === 0 ? x : i % 3 === 1 ? y : 0) + (i % 2));
const face = faceAt(540, 900);
const artist = vi.fn(() => true);
const makeKit = (faces = [face]) => {
  let lose = (): void => undefined;
  const kit = {
    prepare: vi.fn(async (_look: string) => undefined),
    live: vi.fn(),
    find: vi.fn(async (_photo: HTMLCanvasElement) => faces),
    stillArtist: vi.fn(() => artist),
    isLost: vi.fn(() => false),
    lost: new Promise<void>((resolve) => (lose = resolve)),
    close: vi.fn(),
  };
  return Object.assign(kit satisfies FaceKit, { lose });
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
/** What the camera shows: one look, or two in the middle of a swipe. */
const showing = () => {
  const { left, right, covered } = liveNow().view()!;
  return right ? [left.faceArt ?? "usual", right.faceArt ?? "usual", Math.round(covered * 100)] : (left.faceArt ?? "usual");
};
const row = () => sheet().getByRole("radiogroup");
/** A finger on the row itself: the browser moves it and says so. */
const scrollRow = (places: number) => act(() => {
  fireEvent.pointerDown(row());
  row().scrollLeft = places * 72;
  fireEvent.scroll(row());
});
const asked = () => mocks.fetch.mock.calls.map(([url]) => url).filter((url) => String(url).startsWith("/api/funny-selfies"));
const answer = (allowed: unknown, ok = true) => mocks.fetch.mockImplementation(async (url) => ({ ok, json: async () => (String(url).startsWith("/api/funny-selfies") ? { allowed } : {}) }));
const drawn = () => mocks.captureFrame.mock.calls.map(([input]) => input as { source: unknown; spec: StoryRenderSpec; faceArtist: unknown });
const open = async (payload = result(1)) => {
  const view = render(createElement(StoryShareLauncher, { payload }));
  fireEvent.click(screen.getByRole("button", { name: /^Take a/ }));
  await flush();
  // Opening the camera, then loading the module, take a few turns.
  for (let i = 0; i < 5; i += 1) await flush();
  return view;
};

beforeEach(() => {
  vi.useFakeTimers();
  mocks.openFaceKit.mockReset();
  mocks.size = [1080, 1920];
  mocks.canMakeVideo = false;
  mocks.record.mockReset();
  mocks.fetch.mockReset();
  answer(true);
  vi.stubGlobal("fetch", mocks.fetch);
  vi.stubEnv("NEXT_PUBLIC_FUNNY_SELFIES", "all");
  scrollLikeABrowser();
  mocks.live.mockReset().mockImplementation(({ onShown }: LivePictureInput) => {
    onShown?.(true);
    return () => undefined;
  });
  mocks.captureFrame.mockReset().mockResolvedValue(new Blob(["x"]));
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: () => undefined });
});
afterEach(() => {
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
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

const USUAL = ["House Lights", "Champion Card", "Bar Print"];

describe("where they are on", () => {
  const at = (venueId: string) => ({ ...result(1), venueId });

  it.each([
    ["off", "venue-hightop-test", false],
    ["", "venue-hightop-test", false],
    ["yes", "venue-hightop-test", false],
    ["own", "somebody-elses-bar", false],
    ["own", "venue-hightop-test", true],
    ["all", "somebody-elses-bar", true],
  ])("switch “%s”, %s: %s", async (setting, venueId, on) => {
    vi.stubEnv("NEXT_PUBLIC_FUNNY_SELFIES", setting);
    mocks.openFaceKit.mockResolvedValue(makeKit());
    await open(at(venueId));
    expect(looks().includes("Crown")).toBe(on);
    expect([asked().length, mocks.openFaceKit.mock.calls.length]).toEqual(on ? [1, 1] : [0, 0]);
  });

  it.each([
    ["no", () => answer(false)],
    ["an error", () => answer(true, false)],
    ["nothing", () => mocks.fetch.mockRejectedValue(new Error("offline"))],
  ])("the server says %s: the usual three, and nothing of the tracker is loaded", async (_name, reply) => {
    reply();
    await open();
    expect([looks(), on()]).toEqual([USUAL, "House Lights"]);
    expect([asked(), mocks.openFaceKit.mock.calls.length]).toEqual([["/api/funny-selfies?venueId=v"], 0]);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("another game, or no place: nobody even asks", async () => {
    await open(buildStorySharePayload("category-blitz", { venueId: "v", userId: "u", username: "ace", finalRank: 1, finalPoints: 50 }));
    cleanup();
    await open(result(null));
    expect([looks(), asked()]).toEqual([USUAL, []]);
    await shutter();
    expect(drawn()).toHaveLength(1);
    expect(drawn()[0].spec).not.toHaveProperty("faceArt");
    expect(mocks.openFaceKit).not.toHaveBeenCalled();
  });

  it("the ready-made designs don't load the tracker", async () => {
    render(createElement(StoryShareLauncher, { payload: result(1) }));
    fireEvent.click(screen.getByRole("button", { name: "Design a victory post" }));
    for (let i = 0; i < 5; i += 1) await flush();
    expect(mocks.openFaceKit).not.toHaveBeenCalled();
  });
});

describe("opening", () => {
  /** The tracker, arriving when told to. */
  const later = () => {
    let arrive: (kit: FaceKit) => void = () => undefined;
    mocks.openFaceKit.mockReturnValue(new Promise((resolve) => (arrive = resolve)));
    return (kit = makeKit()) => act(async () => arrive(kit));
  };

  it("a winner sees House Lights at once, and Crown as soon as the tracker is here", async () => {
    const [kit, arrive] = [makeKit(), later()];
    await open();
    expect([looks(), on(), showing()]).toEqual([USUAL, "House Lights", "usual"]);
    expect(mocks.openFaceKit).toHaveBeenCalledWith("crown", "GPU");
    await arrive(kit);
    expect(looks()).toEqual(["Crown", "Brainiac", "Nerd", "Mad Genius", ...USUAL]);
    expect([on(), showing(), liveNow().faceKit]).toEqual(["Crown", "crown", kit]);
    // The one on, then the one a swipe away.
    expect(kit.prepare.mock.calls).toEqual([["crown"], ["brainiac"]]);
  });

  it.each([
    [2, "Brainiac"],
    [4, "Dunce"],
  ])("place %i opens on %s", async (place, name) => {
    mocks.openFaceKit.mockResolvedValue(makeKit());
    await open(result(place));
    expect(on()).toBe(name);
  });

  it("never switches once the player has chosen; the funny ones join the row beside it", async () => {
    const arrive = later();
    await open();
    choose("Bar Print");
    await arrive();
    expect([looks().length, on(), showing()]).toEqual([7, "Bar Print", "usual"]);
    expect(row().scrollLeft).toBe(6 * 72);
  });

  it("choosing House Lights, the one already on, is a choice too", async () => {
    const arrive = later();
    await open();
    choose("House Lights");
    await arrive();
    expect(on()).toBe("House Lights");
  });

  it("never switches once a photo is taken, or the timer is counting for one", async () => {
    const arrive = later();
    await open();
    await shutter();
    expect(drawn()).toHaveLength(1);
    await arrive();
    expect([looks().length, on(), drawn().length]).toEqual([7, "House Lights", 1]);
    cleanup();

    const again = later();
    await open();
    fireEvent.click(sheet().getByRole("button", { name: "Timer, 3 sec" }));
    fireEvent.click(sheet().getByRole("button", { name: "Take the picture" }));
    await again();
    expect(on()).toBe("House Lights");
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
  const usual = USUAL;

  it("not possible on this phone: the usual three, no error", async () => {
    mocks.openFaceKit.mockRejectedValue(new Error("no"));
    await open();
    expect([looks(), on()]).toEqual([usual, "House Lights"]);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("not here in 8 s: it is offered later but never switched to", async () => {
    let arrive: (kit: FaceKit) => void = () => undefined;
    mocks.openFaceKit.mockReturnValue(new Promise((resolve) => (arrive = resolve)));
    await open();
    await pass(8100);
    expect([looks(), on()]).toEqual([usual, "House Lights"]);
    await act(async () => arrive(makeKit()));
    expect(looks()).toContain("Crown");
    expect(on()).toBe("House Lights");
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

  /** The kits, one after the other, as the sheet opens them. */
  const kits = (count: number, faces = [face]) => {
    const made = Array.from({ length: count }, () => makeKit(faces));
    for (const kit of made) mocks.openFaceKit.mockResolvedValueOnce(kit);
    return made;
  };
  const settle = async () => {
    for (let i = 0; i < 5; i += 1) await flush();
  };
  const canShare = () => !sheet().getByRole("button", { name: "Facebook" }).hasAttribute("disabled");

  it("stopped twice within 30 s: opened again once, then left alone", async () => {
    const [first, second] = kits(2);
    await open();
    await act(async () => liveNow().onFaceTrouble?.("tracker"));
    await settle();
    expect(first.close).toHaveBeenCalled();
    expect([on(), liveNow().faceKit]).toEqual(["Crown", second]);
    await act(async () => liveNow().onFaceTrouble?.("tracker"));
    expect(looks()).toEqual(usual);
    expect(mocks.openFaceKit).toHaveBeenCalledTimes(2);
  });

  it("a tracker that stopped is opened again on the plain processor; a lost drawing engine changes nothing (R5)", async () => {
    const [first, second, third] = kits(4);
    const asked = () => mocks.openFaceKit.mock.calls.map(([, delegate]) => delegate);
    await open();
    await act(async () => first.lose());
    await settle();
    await pass(31_000);
    // The phone took everything back at once: the tracker's complaint says nothing about the graphics chip.
    second.isLost.mockReturnValue(true);
    await act(async () => liveNow().onFaceTrouble?.("tracker"));
    await settle();
    expect(asked()).toEqual(["GPU", "GPU", "GPU"]);
    await pass(31_000);
    expect(liveNow().faceKit).toBe(third);
    await act(async () => liveNow().onFaceTrouble?.("tracker"));
    await settle();
    expect([asked().at(-1), on()]).toEqual(["CPU", "Crown"]);
  });

  it("one loss, said twice, counts once", async () => {
    const [first, second] = kits(2);
    await open();
    await act(async () => {
      liveNow().onFaceTrouble?.("painter");
      first.lose();
    });
    await settle();
    expect([on(), liveNow().faceKit, mocks.openFaceKit.mock.calls.length]).toEqual(["Crown", second, 2]);
  });

  it("the drawing engine is lost under a finished photo, again and again: drawn afresh each time, and only then shared (R2)", async () => {
    const all = kits(4);
    await open();
    await shutter();
    for (const [i, kit] of all.slice(0, 3).entries()) {
      expect(canShare()).toBe(true);
      const before = drawn().length;
      let arrive: () => void = () => undefined;
      mocks.openFaceKit.mockReset().mockReturnValue(new Promise((resolve) => (arrive = () => resolve(all[i + 1]))));
      await act(async () => kit.lose());
      await settle();
      expect([canShare(), drawn().length, on()]).toEqual([false, before, "Crown"]);
      await act(async () => arrive());
      await settle();
      expect([canShare(), on()]).toEqual([true, "Crown"]);
      expect(drawn().at(-1)).toMatchObject({ spec: { faceArt: "crown" }, faceArtist: artist });
      await pass(60_000);
    }
    // The people were found once and stay with the photo.
    expect(all.map(({ find }) => find.mock.calls.length)).toEqual([1, 0, 0, 0]);
  });

  it("lost while the photo is still being searched: the next one searches it, and the old search is no second failure", async () => {
    const [first, second] = kits(2);
    let refuse: (error: Error) => void = () => undefined;
    first.find.mockReturnValue(new Promise((_, reject) => (refuse = reject)));
    await open();
    await shutter();
    await act(async () => first.lose());
    await settle();
    await act(async () => refuse(new Error("The tracker was closed")));
    await settle();
    expect([second.find.mock.calls.length, on(), canShare()]).toEqual([1, "Crown", true]);
  });

  it("lost while another app is in front: opened again when the player is back", async () => {
    const [first, second] = kits(2);
    await open();
    const setHidden = (hidden: boolean) => act(async () => {
      Object.defineProperty(document, "visibilityState", { value: hidden ? "hidden" : "visible", configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await setHidden(true);
    await act(async () => first.lose());
    await pass(60_000);
    expect(mocks.openFaceKit).toHaveBeenCalledTimes(1);
    await setHidden(false);
    await settle();
    expect([liveNow().faceKit, on()]).toEqual([second, "Crown"]);
  });

  it("the photo can't be searched, twice: House Lights, ready to share (R4)", async () => {
    for (const kit of kits(2)) kit.find.mockRejectedValue(new Error("silent"));
    await open(result(4));
    await shutter();
    await settle();
    expect([looks(), on(), canShare()]).toEqual([usual, "House Lights", true]);
    expect(drawn().at(-1)!.spec).not.toHaveProperty("faceArt");
  });

  describe("one filter's drawings don't come (R8)", () => {
    const withoutNerd = async () => {
      const kit = makeKit();
      kit.prepare.mockImplementation(async (look) => {
        if (look === "nerd") throw new Error("offline");
        return undefined;
      });
      mocks.openFaceKit.mockResolvedValue(kit);
      await open();
      return kit;
    };

    it("the camera goes back to the last look that could be drawn, and the filter can be tapped again", async () => {
      const kit = await withoutNerd();
      choose("Nerd");
      await settle();
      expect([looks().length, on(), showing(), row().scrollLeft]).toEqual([7, "Crown", "crown", 0]);
      kit.prepare.mockResolvedValue(undefined);
      choose("Nerd");
      await settle();
      expect([on(), showing()]).toEqual(["Nerd", "nerd"]);
      expect([kit.close.mock.calls.length, mocks.openFaceKit.mock.calls.length]).toEqual([0, 1]);
      expect(screen.queryByRole("alert")).toBeNull();
    });

    it("waits for the finger that is still on the row", async () => {
      await withoutNerd();
      scrollRow(2);
      await flush();
      expect(on()).toBe("Nerd");
      await pass(200);
      expect([on(), row().scrollLeft]).toEqual(["Crown", 0]);
    });

    it("a finished photo goes back to House Lights, and the ring says so", async () => {
      await withoutNerd();
      await shutter();
      choose("Nerd");
      await settle();
      expect([looks().length, on(), row().scrollLeft, canShare()]).toEqual([7, "House Lights", 4 * 72, true]);
      expect(drawn().at(-1)!.spec).not.toHaveProperty("faceArt");
    });

    it("not even the first filter's: House Lights", async () => {
      const kit = makeKit();
      kit.prepare.mockRejectedValue(new Error("offline"));
      mocks.openFaceKit.mockResolvedValue(kit);
      await open();
      await settle();
      expect([looks().length, on(), showing()]).toEqual([7, "House Lights", "usual"]);
    });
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

  it("counts only the people in this part of the photo, for each size (R1)", async () => {
    mocks.size = [2560, 1920];
    // A Story shows 740 to 1820 of it, a Post 512 to 2048.
    const kit = makeKit([faceAt(600, 900)]);
    mocks.openFaceKit.mockResolvedValue(kit);
    await open(result(4));
    await shutter();
    expect(screen.getByText("No face found.")).toBeTruthy();
    expect(drawn().at(-1)!.spec).not.toHaveProperty("faceArt");
    fireEvent.click(sheet().getByRole("button", { name: "Post" }));
    await flush();
    expect(screen.queryByText("No face found.")).toBeNull();
    expect(drawn().at(-1)).toMatchObject({ spec: { faceArt: "dunce", height: 1350 }, faceArtist: artist });
    fireEvent.click(sheet().getByRole("button", { name: "Story" }));
    await flush();
    expect(screen.getByText("No face found.")).toBeTruthy();
    expect(kit.find).toHaveBeenCalledTimes(1);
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

describe("the row of filters", () => {
  const start = async () => {
    mocks.openFaceKit.mockResolvedValue(makeKit());
    await open();
  };
  const stage = () => screen.getByRole("region", { name: "Story camera preview" }).parentElement!;
  const at = (clientX: number, clientY = 200) => ({ clientX, clientY, pointerId: 1, isPrimary: true });

  it("a finger on the row: the next filter comes across with it, and is on from halfway", async () => {
    await start();
    scrollRow(0.25);
    expect([showing(), on()]).toEqual([["crown", "brainiac", 25], "Crown"]);
    scrollRow(0.75);
    expect([showing(), on()]).toEqual([["crown", "brainiac", 75], "Brainiac"]);
    scrollRow(1);
    expect(showing()).toBe("brainiac");
  });

  it("a finger on the picture moves the same row, one filter for a whole swipe", async () => {
    await start();
    Object.defineProperty(stage(), "clientWidth", { value: 360, configurable: true });
    fireEvent.pointerDown(stage(), at(300));
    fireEvent.pointerMove(stage(), at(210));
    expect(showing()).toEqual(["crown", "brainiac", 25]);
    fireEvent.pointerUp(stage(), at(210));
    await pass(200);
    expect([on(), showing()]).toEqual(["Brainiac", "brainiac"]);
    // Too short: it goes back.
    fireEvent.pointerDown(stage(), at(300));
    fireEvent.pointerMove(stage(), at(270));
    fireEvent.pointerUp(stage(), at(270));
    await pass(200);
    expect([on(), showing()]).toEqual(["Brainiac", "brainiac"]);
  });

  it("stops at both ends", async () => {
    await start();
    const swipe = (dx: number) => {
      fireEvent.pointerDown(stage(), at(200));
      fireEvent.pointerUp(stage(), at(200 + dx));
    };
    swipe(100);
    expect(on()).toBe("Crown");
    for (let i = 0; i < 9; i += 1) swipe(-100);
    expect(on()).toBe("Bar Print");
  });

  it("dragging the ring moves the row and takes no picture; tapping it does", async () => {
    await start();
    const ring = () => sheet().getByRole("button", { name: "Take the picture" });
    fireEvent.pointerDown(ring(), at(200));
    fireEvent.pointerMove(ring(), at(56));
    fireEvent.pointerUp(ring(), at(56));
    fireEvent.click(ring());
    await pass(200);
    expect([on(), drawn().length]).toEqual(["Nerd", 0]);
    await shutter();
    expect(drawn().at(-1)!.spec.faceArt).toBe("nerd");
  });

  describe("filters that arrive under a finger (R3)", () => {
    const later = async () => {
      let arrive: (kit: FaceKit) => void = () => undefined;
      mocks.openFaceKit.mockReturnValue(new Promise((resolve) => (arrive = resolve)));
      await open();
      Object.defineProperty(stage(), "clientWidth", { value: 360, configurable: true });
      return () => act(async () => arrive(makeKit()));
    };

    it.each([
      ["a nudge changes nothing", 280, "House Lights"],
      ["a swipe moves one filter", 210, "Champion Card"],
      ["a swipe back moves one filter", 390, "Mad Genius"],
    ])("already moving the picture: %s", async (_name, end, name) => {
      const arrive = await later();
      fireEvent.pointerDown(stage(), at(300));
      fireEvent.pointerMove(stage(), at(285));
      await arrive();
      expect([looks().length, on()]).toEqual([7, "House Lights"]);
      fireEvent.pointerMove(stage(), at(end));
      fireEvent.pointerUp(stage(), at(end));
      await pass(200);
      expect(on()).toBe(name);
    });

    it.each([
      ["a tap leaves Crown on", 300, "Crown"],
      ["a swipe moves one on from Crown", 210, "Brainiac"],
    ])("down but still: Crown comes, and %s", async (_name, end, name) => {
      const arrive = await later();
      fireEvent.pointerDown(stage(), at(300));
      await arrive();
      expect(on()).toBe("Crown");
      fireEvent.pointerMove(stage(), at(end));
      fireEvent.pointerUp(stage(), at(end));
      await pass(200);
      expect([on(), row().scrollLeft]).toEqual([name, name === "Crown" ? 0 : 72]);
    });

    it("the ring, or the row itself, being moved is a choice too", async () => {
      for (const move of [
        () => {
          const ring = sheet().getByRole("button", { name: "Take the picture" });
          fireEvent.pointerDown(ring, at(200));
          fireEvent.pointerMove(ring, at(185));
        },
        () => scrollRow(0.2),
      ]) {
        const arrive = await later();
        move();
        await arrive();
        expect([looks().length, on()]).toEqual([7, "House Lights"]);
        cleanup();
      }
    });

    it("filters that go away under a finger: it counts from House Lights", async () => {
      await start();
      Object.defineProperty(stage(), "clientWidth", { value: 360, configurable: true });
      fireEvent.pointerDown(stage(), at(300));
      fireEvent.pointerMove(stage(), at(285));
      await act(async () => liveNow().onFaceTrouble?.("slow"));
      expect([looks(), on()]).toEqual([USUAL, "House Lights"]);
      fireEvent.pointerMove(stage(), at(210));
      expect(showing()).toEqual(["usual", "usual", 25]);
      fireEvent.pointerUp(stage(), at(210));
      await pass(200);
      expect(on()).toBe("Champion Card");
    });
  });

  it("a finished photo is drawn again only when the row has come to rest", async () => {
    await start();
    await shutter();
    const before = drawn().length;
    scrollRow(1);
    scrollRow(2);
    expect([on(), drawn().length]).toEqual(["Nerd", before]);
    await pass(200);
    expect([drawn().length, drawn().at(-1)!.spec.faceArt]).toEqual([before + 1, "nerd"]);
  });

  it("the events say which filter was shared, and House Lights when nobody was found", async () => {
    await start();
    await shutter();
    const sent = () => (JSON.parse(window.sessionStorage.getItem("tp:analytics-queue:v1") ?? "[]") as { type: string; selfieFilter: string | null }[]).map(({ type, selfieFilter }) => [type, selfieFilter]);
    expect(sent()).toContainEqual(["story_share_opened", null]);
    expect(sent()).toContainEqual(["story_capture_completed", "crown"]);
    cleanup();
    window.sessionStorage.clear();
    mocks.openFaceKit.mockResolvedValue(makeKit([]));
    await open();
    await shutter();
    expect(sent()).toContainEqual(["story_capture_completed", "house-lights"]);
  });
});

describe("a clip (V1)", () => {
  const has = (name: string) => sheet().queryByRole("button", { name }) !== null;
  const tap = async (name: string) => {
    fireEvent.click(sheet().getByRole("button", { name }));
    for (let i = 0; i < 3; i += 1) await flush();
  };
  const disabled = (name: string) => sheet().getByRole("button", { name }).hasAttribute("disabled");
  const captured = () => (JSON.parse(window.sessionStorage.getItem("tp:analytics-queue:v1") ?? "[]") as { type: string; pictureKind: string; selfieFilter: string | null; resultReason: string | null }[])
    .filter(({ type }) => type === "story_capture_completed")
    .map(({ pictureKind, selfieFilter, resultReason }) => [pictureKind, selfieFilter, resultReason]);
  /** The recorder, ending when told to. */
  const recorder = () => {
    let settle = { finish: (_faceSeen = true): void => undefined, fail: (_error: Error): void => undefined };
    const calls = { stop: vi.fn(), cancel: vi.fn() };
    mocks.record.mockImplementation((spec: StoryRenderSpec, onStarted: () => void) => ({
      take: { spec, onPicture: vi.fn(), onLost: vi.fn() },
      finished: new Promise((resolve, reject) => {
        settle = { finish: (faceSeen = true) => resolve({ blob: new Blob(["v"], { type: "video/mp4" }), faceSeen, picturesPerSecond: 30 }), fail: reject };
        onStarted();
      }),
      ...calls,
    }));
    const then = (act_: () => void) => act(async () => act_());
    return { ...calls, finish: (faceSeen?: boolean) => then(() => settle.finish(faceSeen)), fail: (error: Error) => then(() => settle.fail(error)) };
  };
  const start = async (payload = result(1), kit = makeKit()) => {
    window.sessionStorage.clear();
    mocks.canMakeVideo = true;
    mocks.openFaceKit.mockResolvedValue(kit);
    await open(payload);
    return kit;
  };

  it("is offered only where the phone can make video, and only to a player with funny filters", async () => {
    mocks.openFaceKit.mockResolvedValue(makeKit());
    await open();
    expect(has("Clip")).toBe(false);
    cleanup();
    await start(buildStorySharePayload("category-blitz", { venueId: "v", userId: "u", username: "ace", finalRank: 1, finalPoints: 50 }));
    expect(has("Clip")).toBe(false);
    cleanup();
    await start();
    expect(has("Clip")).toBe(true);
  });

  it("films the look in the ring, and nothing can change under it", async () => {
    const [made, kit] = [recorder(), await start()];
    await tap("Clip");
    expect([has("Take the picture"), liveNow().view()!.clip]).toEqual([false, null]);
    await tap("Record a clip");
    expect(kit.prepare).toHaveBeenLastCalledWith("crown");
    expect(mocks.record.mock.calls[0][0]).toBe(liveNow().view()!.left);
    expect(liveNow().view()!.clip?.spec).toBe(liveNow().view()!.left);
    choose("Brainiac");
    expect(on()).toBe("Crown");
    expect(["Clip", "Choose a photo", "Timer, 3 sec", "Design a post"].map(disabled)).toEqual([true, true, true, true]);
    await tap("Stop recording");
    expect(made.stop).toHaveBeenCalledTimes(1);
  });

  it("the finished clip is all there is to share: no filters, sizes or effects; Retake goes back", async () => {
    const made = recorder();
    await start();
    await tap("Clip");
    await tap("Record a clip");
    await made.finish();
    expect(screen.getByRole("dialog").querySelector('video[src="blob:x"]')).toBeTruthy();
    expect([has("Post"), has("Confetti"), sheet().queryByRole("radiogroup"), disabled("Facebook")]).toEqual([false, false, null, false]);
    expect(captured()).toEqual([["selfie", "crown", "clip"]]);
    expect(screen.queryByText("No face found.")).toBeNull();
    await tap("Retake");
    expect([on(), has("Record a clip"), liveNow().view()!.clip]).toEqual(["Crown", true, null]);
  });

  it("without anybody in it says so, and doesn't count as the funny filter", async () => {
    const made = recorder();
    await start(result(9));
    await tap("Clip");
    await tap("Record a clip");
    await made.finish(false);
    expect(screen.getByText("No face found.")).toBeTruthy();
    expect(captured()).toEqual([["selfie", "house-lights", "clip"]]);
  });

  it("that couldn't be made says so; one the player ended doesn't", async () => {
    const made = recorder();
    await start();
    await tap("Clip");
    await tap("Record a clip");
    await made.fail(new DOMException("x", "AbortError"));
    expect([has("Record a clip"), screen.queryByRole("alert")]).toEqual([true, null]);
    await tap("Record a clip");
    await made.fail(new Error("x"));
    expect(screen.getByRole("alert").textContent).toBe("That didn't work. Try again.");
    expect(captured()).toEqual([]);
  });

  it("whose drawings don't come is never started", async () => {
    recorder();
    const kit = await start();
    await tap("Clip");
    kit.prepare.mockRejectedValue(new Error("offline"));
    await tap("Record a clip");
    expect(mocks.record).not.toHaveBeenCalled();
    expect(has("Record a clip")).toBe(true);
  });

  it("whose tracker goes away while the drawings load is never started, and says so (VR2)", async () => {
    recorder();
    const kit = await start();
    await tap("Clip");
    let arrive = (): void => undefined;
    kit.prepare.mockReturnValue(new Promise((resolve) => (arrive = () => resolve(undefined))));
    await tap("Record a clip");
    mocks.openFaceKit.mockResolvedValue(makeKit());
    await act(async () => kit.lose());
    for (let i = 0; i < 5; i += 1) await flush();
    await act(async () => arrive());
    await flush();
    expect(mocks.record).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe("That didn't work. Try again.");
    expect(has("Record a clip")).toBe(true);
  });

  it("ends with the camera, and never takes the place of a photo chosen after it (VR3)", async () => {
    const made = recorder();
    await start();
    await tap("Clip");
    await tap("Record a clip");
    await act(async () => mocks.endCamera());
    expect(made.cancel).toHaveBeenCalledTimes(1);
    const input = screen.getByRole("dialog").querySelector('input[type="file"]')!;
    fireEvent.change(input, { target: { files: [new File(["x"], "x.jpg", { type: "image/jpeg" })] } });
    for (let i = 0; i < 3; i += 1) await flush();
    await made.finish();
    await flush();
    expect(screen.getByRole("dialog").querySelector("video[src]")).toBeNull();
    expect(has("Choose another")).toBe(true);
    expect(captured().map(([, , reason]) => reason)).not.toContain("clip");
  });

  it("closing the sheet ends it, and what comes later is dropped", async () => {
    const made = recorder();
    await start();
    await tap("Clip");
    await tap("Record a clip");
    await tap("Close sharing");
    expect(made.cancel).toHaveBeenCalledTimes(1);
    await made.finish();
    expect(captured()).toEqual([]);
  });

  it("the timer films too, and a picture still works after", async () => {
    recorder();
    await start();
    await tap("Clip");
    await tap("Timer, 3 sec");
    await tap("Record a clip");
    expect(mocks.record).not.toHaveBeenCalled();
    for (let second = 0; second < 3; second += 1) await pass(1000);
    await flush();
    expect(mocks.record).toHaveBeenCalledTimes(1);
  });

  it("is a Story, whatever size was chosen before", async () => {
    recorder();
    await start();
    await shutter();
    await flush();
    await tap("Post");
    await tap("Retake");
    expect(liveNow().view()!.left.height).toBe(1350);
    await tap("Clip");
    expect(liveNow().view()!.left.height).toBe(1920);
  });
});
