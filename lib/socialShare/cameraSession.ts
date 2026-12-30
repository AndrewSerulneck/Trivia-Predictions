import type {
  StoryCameraErrorCode,
  StoryCameraFacing,
  StoryCameraSession,
  StoryCameraSessionError,
} from "./contracts";

export type {
  StoryCameraErrorCode,
  StoryCameraSession,
  StoryCameraSessionError,
} from "./contracts";

/** The tall picture we want, as asked of a laptop, or a phone on its side. */
const TALL: MediaTrackConstraints = { width: { ideal: 1080 }, height: { ideal: 1920 }, aspectRatio: { ideal: 9 / 16 } };
/**
 * For a phone held upright, best first. An iPhone can answer a request for a tall picture with a sideways one, whose middle
 * strip then fills the screen about three times too close (docs/funny-selfie-filters-plan.md T11). Asked for a wide
 * picture, it turns it upright itself. The last also crops least if every answer is sideways.
 */
const UPRIGHT_PHONE: readonly MediaTrackConstraints[] = [
  { width: { ideal: 1920 }, height: { ideal: 1080 } },
  TALL,
  { width: { ideal: 1440 }, height: { ideal: 1080 } },
];
/** Longest wait for a camera's first picture. */
const FIRST_PICTURE_MS = 1500;

const isUprightPhone = (): boolean =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse) and (orientation: portrait)").matches;

/** Is this camera's picture sideways? Its settings can't be trusted to say, so look at the first picture. No picture, or the player has left: no. */
const isSideways = async (stream: MediaStream, signal?: AbortSignal): Promise<boolean> => {
  if (typeof document === "undefined" || signal?.aborted) return false;
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  try {
    await new Promise<void>((resolve) => {
      const seen = () => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", seen);
        resolve();
      };
      const timer = setTimeout(seen, FIRST_PICTURE_MS);
      signal?.addEventListener("abort", seen);
      if (typeof video.requestVideoFrameCallback === "function") video.requestVideoFrameCallback(seen);
      else video.addEventListener("playing", seen, { once: true });
      video.srcObject = stream;
      // Refused (low power mode): the size may still come with the first data; the timer ends the wait.
      Promise.resolve(video.play()).catch(() => undefined);
    });
    return video.videoWidth > video.videoHeight;
  } catch {
    return false;
  } finally {
    video.srcObject = null;
  }
};

function getNavigator(): Navigator | null {
  if (typeof navigator === "undefined") {
    return null;
  }
  return navigator;
}

function getErrorName(error: unknown): string | undefined {
  if (error instanceof DOMException || error instanceof Error) {
    return error.name;
  }
  if (typeof error === "object" && error !== null && "name" in error) {
    const name = (error as { name?: unknown }).name;
    return typeof name === "string" ? name : undefined;
  }
  return undefined;
}

function isConstraintRejection(error: unknown): boolean {
  const name = getErrorName(error);
  return name === "OverconstrainedError" || name === "ConstraintNotSatisfiedError";
}

function createCameraSessionError(
  code: StoryCameraErrorCode,
  message: string,
  cause?: unknown
): StoryCameraSessionError {
  return {
    code,
    message,
    name: getErrorName(cause),
    cause,
  };
}

function assertCameraSupported(): Navigator {
  const nav = getNavigator();
  if (typeof window !== "undefined" && window.isSecureContext === false) {
    throw createCameraSessionError(
      "insecure-context",
      "Camera access requires a secure browser context."
    );
  }

  if (typeof nav?.mediaDevices?.getUserMedia !== "function") {
    throw createCameraSessionError(
      "unsupported-browser",
      "This browser does not support camera capture."
    );
  }

  return nav;
}

export function normalizeCameraSessionError(error: unknown): StoryCameraSessionError {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string"
  ) {
    const code = (error as { code: string }).code;
    if (
      code === "permission-denied" ||
      code === "no-camera" ||
      code === "insecure-context" ||
      code === "unsupported-browser" ||
      code === "unknown"
    ) {
      return error as StoryCameraSessionError;
    }
  }

  const name = getErrorName(error);
  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
    case "SecurityError":
      return createCameraSessionError(
        "permission-denied",
        "Camera permission was denied.",
        error
      );
    case "NotFoundError":
    case "DevicesNotFoundError":
    case "OverconstrainedError":
    case "ConstraintNotSatisfiedError":
      return createCameraSessionError(
        "no-camera",
        "No camera was found.",
        error
      );
    case "NotSupportedError":
      return createCameraSessionError(
        "unsupported-browser",
        "This browser does not support camera capture.",
        error
      );
    case "TypeError":
      if (typeof window !== "undefined" && window.isSecureContext === false) {
        return createCameraSessionError(
          "insecure-context",
          "Camera access requires a secure browser context.",
          error
        );
      }
      break;
  }

  return createCameraSessionError(
    "unknown",
    "Camera capture failed unexpectedly.",
    error
  );
}

export function stopCameraStream(stream: MediaStream | null | undefined): void {
  if (!stream || typeof stream.getTracks !== "function") {
    return;
  }

  for (const track of stream.getTracks()) {
    track.stop();
  }
}

/** Which camera a stream comes from. A laptop's doesn't say: it faces the player, whatever was asked for. */
function streamFacing(stream: MediaStream, asked: StoryCameraFacing, exact: boolean): StoryCameraFacing {
  const reported = stream.getVideoTracks?.()[0]?.getSettings?.().facingMode;
  if (reported === "user" || reported === "environment") return reported;
  return exact ? asked : "user";
}

/**
 * Opens the front or back camera; where the phone can't promise that one, whichever camera it has. On a phone held upright
 * the picture is upright too, if the phone has any way to give one. `signal`: the player left; the camera is let go.
 */
export async function requestCameraSession(facing: StoryCameraFacing, signal?: AbortSignal): Promise<StoryCameraSession> {
  const nav = assertCameraSupported();
  const open = async (shape: MediaTrackConstraints, exact: boolean): Promise<StoryCameraSession> => {
    const constraints: MediaStreamConstraints = { audio: false, video: { facingMode: exact ? { exact: facing } : facing, ...shape } };
    const stream = await nav.mediaDevices.getUserMedia(constraints);
    return {
      stream,
      constraints,
      usedFallback: !exact,
      facing: streamFacing(stream, facing, exact),
      stop: () => stopCameraStream(stream),
    };
  };
  const openAny = async (shape: MediaTrackConstraints): Promise<StoryCameraSession> => {
    try {
      return await open(shape, true);
    } catch (error) {
      if (!isConstraintRejection(error)) throw error;
    }
    return open(shape, false);
  };

  try {
    if (!isUprightPhone()) return await openAny(TALL);
    const [first, ...others] = UPRIGHT_PHONE;
    let session = await openAny(first);
    for (const shape of others) {
      if (!(await isSideways(session.stream, signal)) || signal?.aborted) break;
      // Let go first: a phone runs one camera at a time. If another way of asking fails, a sideways picture beats none.
      session.stop();
      session = await openAny(shape).catch(() => openAny(first));
    }
    if (signal?.aborted) session.stop();
    return session;
  } catch (error) {
    throw normalizeCameraSessionError(error);
  }
}

export async function hasSecondCamera(): Promise<boolean> {
  try {
    const devices = (await getNavigator()?.mediaDevices?.enumerateDevices?.()) ?? [];
    return devices.filter((device) => device.kind === "videoinput").length > 1;
  } catch {
    return false;
  }
}
