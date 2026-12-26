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
