import { afterEach, describe, expect, it, vi } from "vitest";
import {
  normalizeCameraSessionError,
  hasSecondCamera,
  requestCameraSession,
  stopCameraStream,
} from "@/lib/socialShare/cameraSession";

type NavigatorStub = Partial<Navigator>;

function installNavigator(value: NavigatorStub): void {
  Object.defineProperty(globalThis, "navigator", {
    value,
    configurable: true,
  });
}

function installWindow(value: Partial<Window>): void {
  Object.defineProperty(globalThis, "window", {
    value,
    configurable: true,
  });
}

function namedError(name: string): Error {
  const error = new Error(name);
  error.name = name;
  return error;
}

function createStreamStub(trackCount = 2): MediaStream {
  return {
    getTracks: vi.fn(() =>
      Array.from({ length: trackCount }, () => ({
        stop: vi.fn(),
      }))
    ),
  } as unknown as MediaStream;
}

describe("social share camera session", () => {
  afterEach(() => {
    Reflect.deleteProperty(globalThis, "navigator");
    Reflect.deleteProperty(globalThis, "window");
    vi.restoreAllMocks();
  });

  it("requests the front-facing camera with exact mobile constraints first", async () => {
    const stream = createStreamStub();
    const getUserMedia = vi.fn().mockResolvedValue(stream);
    installNavigator({
      mediaDevices: { getUserMedia } as unknown as MediaDevices,
    });
    installWindow({ isSecureContext: true } as Partial<Window>);

    const session = await requestCameraSession("user");

    expect(session.stream).toBe(stream);
    expect(session.usedFallback).toBe(false);
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: false,
      video: expect.objectContaining({
        facingMode: { exact: "user" },
        width: { ideal: 1080 },
        height: { ideal: 1920 },
      }),
    });
  });

  it("falls back to soft front-camera constraints when exact constraints fail", async () => {
    const stream = createStreamStub();
    const getUserMedia = vi
      .fn()
      .mockRejectedValueOnce(namedError("OverconstrainedError"))
      .mockResolvedValueOnce(stream);
    installNavigator({
      mediaDevices: { getUserMedia } as unknown as MediaDevices,
    });
    installWindow({ isSecureContext: true } as Partial<Window>);

    const session = await requestCameraSession("user");

    expect(session.stream).toBe(stream);
    expect(session.usedFallback).toBe(true);
    expect(getUserMedia).toHaveBeenCalledTimes(2);
    expect(getUserMedia).toHaveBeenNthCalledWith(2, {
      audio: false,
      video: expect.objectContaining({
        facingMode: "user",
        width: { ideal: 1080 },
        height: { ideal: 1920 },
      }),
    });
  });

  it.each([
    // [asked, what the track says, exact constraint accepted, the camera that opened]
    ["environment", "environment", true, "environment"],
    ["environment", undefined, true, "environment"],
    ["environment", "user", false, "user"],
    ["environment", undefined, false, "user"],
    ["user", undefined, true, "user"],
  ] as const)("asked for %s, track says %s, exact %s: the %s camera", async (asked, reported, exact, facing) => {
    const stream = { getTracks: () => [], getVideoTracks: () => [{ getSettings: () => ({ facingMode: reported }) }] } as unknown as MediaStream;
    const getUserMedia = vi.fn().mockResolvedValue(stream);
    if (!exact) getUserMedia.mockRejectedValueOnce(namedError("OverconstrainedError"));
    installNavigator({ mediaDevices: { getUserMedia } as unknown as MediaDevices });
    installWindow({ isSecureContext: true } as Partial<Window>);
    const session = await requestCameraSession(asked);
    expect(session.facing).toBe(facing);
    expect(session.usedFallback).toBe(!exact);
  });

  it("knows a second camera from a microphone, and says no when the browser won't tell", async () => {
    const list = (...kinds: string[]) => ({ mediaDevices: { enumerateDevices: async () => kinds.map((kind) => ({ kind })) } as unknown as MediaDevices });
    installNavigator(list("videoinput", "audioinput", "videoinput"));
    expect(await hasSecondCamera()).toBe(true);
    installNavigator(list("videoinput", "audioinput"));
    expect(await hasSecondCamera()).toBe(false);
    installNavigator({ mediaDevices: { enumerateDevices: async () => Promise.reject(new Error("blocked")) } as unknown as MediaDevices });
    expect(await hasSecondCamera()).toBe(false);
    installNavigator({});
    expect(await hasSecondCamera()).toBe(false);
  });

  it("does not retry when permission is denied", async () => {
    const getUserMedia = vi.fn().mockRejectedValue(namedError("NotAllowedError"));
    installNavigator({
      mediaDevices: { getUserMedia } as unknown as MediaDevices,
    });
    installWindow({ isSecureContext: true } as Partial<Window>);

    await expect(requestCameraSession("user")).rejects.toMatchObject({
      code: "permission-denied",
      name: "NotAllowedError",
    });
    expect(getUserMedia).toHaveBeenCalledTimes(1);
  });

  it("returns unsupported when browser camera APIs are unavailable", async () => {
    installNavigator({});
    installWindow({ isSecureContext: true } as Partial<Window>);

    await expect(requestCameraSession("user")).rejects.toMatchObject({
      code: "unsupported-browser",
    });
  });

  it("returns insecure-context before probing unsupported camera APIs", async () => {
    installNavigator({});
    installWindow({ isSecureContext: false } as Partial<Window>);

    await expect(requestCameraSession("user")).rejects.toMatchObject({
      code: "insecure-context",
    });
  });

  it("normalizes common camera failures", () => {
    expect(normalizeCameraSessionError(namedError("NotFoundError"))).toMatchObject({
      code: "no-camera",
    });
    expect(normalizeCameraSessionError(namedError("NotSupportedError"))).toMatchObject({
      code: "unsupported-browser",
    });
    expect(normalizeCameraSessionError(namedError("NotReadableError"))).toMatchObject({
      code: "unknown",
    });
  });

  it("stops every stream track during cleanup", () => {
    const trackA = { stop: vi.fn() };
    const trackB = { stop: vi.fn() };
    const stream = {
      getTracks: vi.fn(() => [trackA, trackB]),
    } as unknown as MediaStream;

    stopCameraStream(stream);

    expect(trackA.stop).toHaveBeenCalledTimes(1);
    expect(trackB.stop).toHaveBeenCalledTimes(1);
  });

  it("exposes a session stop helper bound to the returned stream", async () => {
    const track = { stop: vi.fn() };
    const stream = {
      getTracks: vi.fn(() => [track]),
    } as unknown as MediaStream;
    installNavigator({
      mediaDevices: { getUserMedia: vi.fn().mockResolvedValue(stream) } as unknown as MediaDevices,
    });
    installWindow({ isSecureContext: true } as Partial<Window>);

    const session = await requestCameraSession("user");
    session.stop();

    expect(track.stop).toHaveBeenCalledTimes(1);
  });
});

// docs/funny-selfie-filters-plan.md T11: an iPhone held upright can answer a request for a tall picture with a sideways one.
describe("a phone held upright", () => {
  type Size = [width: number, height: number];
  /** `answers`: the size each way of asking gives, by the width asked for. */
  const phone = (answers: Record<number, Size | "fails" | "blank">, upright = true) => {
    const opened: number[] = [];
    let live = 0;
    const getUserMedia = vi.fn(async ({ video }: { video: { width: { ideal: number } } }) => {
      const asked = video.width.ideal;
      const size = answers[asked];
      if (size === "fails") throw namedError("NotReadableError");
      opened.push(asked);
      live += 1;
      expect(live).toBe(1);
      return { size, getTracks: () => [{ stop: () => (live -= 1) }] };
    });
    installNavigator({ mediaDevices: { getUserMedia } as unknown as MediaDevices });
    installWindow({ isSecureContext: true, matchMedia: () => ({ matches: upright }) } as unknown as Window);
    const video = () => {
      const made = {
        srcObject: null as { size: Size | "blank" } | null,
        videoWidth: 0,
        videoHeight: 0,
        play: async () => undefined,
        requestVideoFrameCallback: (seen: () => void) => setTimeout(() => {
          // It may have been let go already.
          const size = made.srcObject?.size;
          if (!size || size === "blank") return;
          [made.videoWidth, made.videoHeight] = size;
          seen();
        }, 0),
      };
      return made;
    };
    Object.defineProperty(globalThis, "document", { value: { createElement: video }, configurable: true });
    return { opened, live: () => live };
  };
  const sizeOf = async (session: Promise<{ stream: MediaStream }>) => ((await session).stream as unknown as { size: Size }).size;
  afterEach(() => {
    Reflect.deleteProperty(globalThis, "document");
    Reflect.deleteProperty(globalThis, "navigator");
    Reflect.deleteProperty(globalThis, "window");
  });

  it("is asked for a wide picture, which it turns upright, once", async () => {
    const { opened } = phone({ 1920: [1080, 1920], 1080: [1920, 1080], 1440: [1080, 1440] });
    expect(await sizeOf(requestCameraSession("user"))).toEqual([1080, 1920]);
    expect(opened).toEqual([1920]);
  });

  it("is asked another way when the first picture is sideways, with one camera on at a time", async () => {
    const { opened, live } = phone({ 1920: [1920, 1080], 1080: [1080, 1920], 1440: [1440, 1080] });
    expect(await sizeOf(requestCameraSession("environment"))).toEqual([1080, 1920]);
    expect(opened).toEqual([1920, 1080]);
    expect(live()).toBe(1);
  });

  it("keeps the least cropped picture when every answer is sideways", async () => {
    phone({ 1920: [1920, 1080], 1080: [1920, 1080], 1440: [1440, 1080] });
    expect(await sizeOf(requestCameraSession("user"))).toEqual([1440, 1080]);
  });

  it("still has a camera when another way of asking fails", async () => {
    const { live } = phone({ 1920: [1920, 1080], 1080: "fails", 1440: "fails" });
    expect(await sizeOf(requestCameraSession("user"))).toEqual([1920, 1080]);
    expect(live()).toBe(1);
  });

  it("lets go of the camera, and asks no more, once the player has left", async () => {
    const { opened, live } = phone({ 1920: [1920, 1080], 1080: [1080, 1920], 1440: [1080, 1440] });
    const leaving = new AbortController();
    const session = requestCameraSession("user", leaving.signal);
    leaving.abort();
    await session;
    expect(opened).toEqual([1920]);
    expect(live()).toBe(0);
  });

  it("a camera that never gives a picture is let go the moment the player leaves (R10)", async () => {
    const { opened, live } = phone({ 1920: "blank" });
    const leaving = new AbortController();
    const session = requestCameraSession("user", leaving.signal);
    setTimeout(() => leaving.abort(), 50);
    await new Promise((done) => setTimeout(done, 100));
    expect([opened, live()]).toEqual([[1920], 0]);
    await session;
  });

  it("a laptop, or a phone on its side, is asked as before and never checked", async () => {
    const { opened } = phone({ 1080: [1280, 720] }, false);
    expect(await sizeOf(requestCameraSession("user"))).toEqual([1280, 720]);
    expect(opened).toEqual([1080]);
  });
});
