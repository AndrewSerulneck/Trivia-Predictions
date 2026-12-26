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

const cameraConstraints = (facingMode: ConstrainDOMString): MediaStreamConstraints => ({
  audio: false,
  video: {
    facingMode,
    width: { ideal: 1080 },
    height: { ideal: 1920 },
    aspectRatio: { ideal: 9 / 16 },
  },
});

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

/** Opens the front or back camera; where the phone can't promise that one, whichever camera it has. */
export async function requestCameraSession(facing: StoryCameraFacing): Promise<StoryCameraSession> {
  const nav = assertCameraSupported();
  const open = async (constraints: MediaStreamConstraints, exact: boolean): Promise<StoryCameraSession> => {
    const stream = await nav.mediaDevices.getUserMedia(constraints);
    return {
      stream,
      constraints,
      usedFallback: !exact,
      facing: streamFacing(stream, facing, exact),
      stop: () => stopCameraStream(stream),
    };
  };

  try {
    return await open(cameraConstraints({ exact: facing }), true);
  } catch (error) {
    if (!isConstraintRejection(error)) {
      throw normalizeCameraSessionError(error);
    }
  }

  try {
    return await open(cameraConstraints(facing), false);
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
