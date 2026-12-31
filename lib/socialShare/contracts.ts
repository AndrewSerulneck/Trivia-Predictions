import type { FunnyFilterId } from "@/lib/faceFilters/filters";
import type { StoryShareGameType } from "./shareGames";

export type { StoryShareGameType } from "./shareGames";

export type StoryShareTemplateVariant =
  | "default"
  | "champion"
  | "top3"
  | "funny"
  | "minimal";

export type StoryShareFallbackMode =
  | "web-share"
  | "download"
  | "deep-link"
  | "copy-only";

export type CameraPermissionState =
  | "unknown"
  | "prompt"
  | "granted"
  | "denied"
  | "unsupported";

/** What is shared: the camera's picture, a photo chosen on the phone, or a ready-made design. */
export const STORY_SHARE_PICTURE_KINDS = ["selfie", "photo", "design"] as const;
export type StorySharePictureKind = (typeof STORY_SHARE_PICTURE_KINDS)[number];

/** The phone's front ("user") or back ("environment") camera. */
export type StoryCameraFacing = "user" | "environment";

export type StoryCameraErrorCode =
  | "permission-denied"
  | "no-camera"
  | "insecure-context"
  | "unsupported-browser"
  | "unknown";

export interface StoryCameraSessionError {
  code: StoryCameraErrorCode;
  message: string;
  name?: string;
  cause?: unknown;
}

export interface StoryCameraSession {
  stream: MediaStream;
  constraints: MediaStreamConstraints;
  usedFallback: boolean;
  /** The camera that really opened: a phone may answer a request for the back camera with the front one. */
  facing: StoryCameraFacing;
  stop: () => void;
}

export type StorySharePipelineStatus =
  | "shared"
  | "unsupported"
  | "canceled"
  | "failed";

export interface StoryShareFileInput {
  blob: Blob;
  fileName?: string;
  fileType?: string;
}

export interface StoryShareRequest extends StoryShareFileInput {
  title?: string;
  text?: string;
  url?: string;
}

export interface StorySharePipelineResult {
  status: StorySharePipelineStatus;
  fallbackRecommended: boolean;
  file?: File;
  reason?: string;
  error?: unknown;
}

export type StorySaveImageStatus = "saved" | "unsupported" | "failed";

export interface StorySaveImageRequest extends StoryShareFileInput {
  objectUrl?: string;
}

export interface StorySaveImageResult {
  status: StorySaveImageStatus;
  reason?: string;
  error?: unknown;
}

export type StoryExternalAppTarget = "instagram" | "facebook";

export interface StoryExternalAppOption {
  target: StoryExternalAppTarget;
  label: string;
  appName: string;
  deepLinkUrl: string;
  webFallbackUrl: string;
  likelyAvailable: boolean;
  canAttachImage: false;
  guidance: string;
}

export type StoryExternalAppOpenStatus = "opened" | "unsupported" | "failed";

export interface StoryExternalAppOpenResult {
  status: StoryExternalAppOpenStatus;
  reason?: string;
  error?: unknown;
}

/**
 * A prize won, as the share picture shows it — the fields of `PrizeCardFace`
 * (lib/prizeCardFace.ts) the picture needs, never a coupon code, QR or card number.
 */
export interface StorySharePrize {
  headline: string;
  headlineKind: "amount" | "phrase";
  label: "GIFT CARD" | "PRIZE";
}

export interface StorySharePayload {
  gameType: StoryShareGameType;
  venueId: string;
  venueName: string | null;
  /** "1010 Pacific St" / "Brooklyn, NY" (shareVenue.ts); null = the picture shows the name only. */
  venueAddress?: StoryShareVenueAddress | null;
  /**
   * The bar's Instagram handle without the "@", only when the venue shows it (Phase 9e). Set by
   * `applyShareVenue` alone — never by a screen.
   */
  venueInstagram?: string | null;
  /** Set only for a prize win: the picture leads with the prize (Andrew's "off my tab" line). */
  prize?: StorySharePrize | null;
  userId: string;
  username: string;
  title: string;
  subtitle?: string | null;
  finalRank?: number | null;
  finalPoints?: number | null;
  correctRate?: number | null;
  isChampion?: boolean;
  achievedAtIso: string;
}

export interface StoryShareCapabilitySnapshot {
  hasMediaDevices: boolean;
  hasFrontCamera: boolean;
  canWebShare: boolean;
  canShareFiles: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isStandalone: boolean;
  instagramDeepLinkLikely: boolean;
  facebookDeepLinkLikely: boolean;
}

/**
 * When a block of a bar's post arrives in its Reel (lib/promo/promoReelRender.ts); without one it is there from the start. The
 * still picture ignores it.
 */
export type StoryBeat = "title" | "when" | "prize" | "details";

export interface StoryTextBlock {
  beat?: StoryBeat;
  text: string;
  x: number;
  y: number;
  maxWidth: number;
  font: string;
  color: string;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  strokeColor?: string;
  strokeWidth?: number;
  shadowColor?: string;
  shadowBlur?: number;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  lineHeight?: number;
  maxLines?: number;
  /** Shrink the font (in 4px steps, never below this) until the text fits `maxLines` untruncated. */
  fitMinPx?: number;
  /** Centre the wrapped lines vertically on this y instead of starting at `y`. */
  centerY?: number;
  /** Radians, clockwise, about (`x`, `centerY` ?? `y`). */
  rotate?: number;
  /** Extra px between letters (canvas `letterSpacing`; ignored where a browser lacks it). */
  letterSpacing?: number;
  /** 0–1. */
  opacity?: number;
}

export interface StoryShareVenueAddress {
  /** "1010 Pacific St" — the street only, never the full formatted address. */
  street: string | null;
  /** "Brooklyn, NY". */
  locality: string | null;
}

export interface StoryGradientStop {
  offset: number;
  color: string;
}

export type StoryFill =
  | { kind: "solid"; color: string }
  | { kind: "linear"; x0: number; y0: number; x1: number; y1: number; stops: StoryGradientStop[] }
  | { kind: "radial"; cx: number; cy: number; r: number; stops: StoryGradientStop[] };

export interface StoryStroke {
  color: string;
  width: number;
  cap?: CanvasLineCap;
  join?: CanvasLineJoin;
  /** As canvas `setLineDash`: [0.1, 29] with a round cap draws dots. */
  dash?: number[];
}

/** Draws a block at translate(x, y) · rotate · scale: its own coordinates are then local to (x, y). */
export interface StoryTransform {
  x: number;
  y: number;
  /** Radians, clockwise. */
  rotate?: number;
  scale?: number;
  /** Vertical scale, when it differs from `scale` (an elliptical glow). */
  scaleY?: number;
}

/**
 * A rounded rect, or any SVG path (`path`), filled and/or stroked. The game-themed Share to social
 * pictures (docs/game-themes-plan.md Phase 2) draw all their artwork with these, as vectors: no
 * rasterised SVG, so no font trap and nothing to load before a Reel frame is painted.
 */
export interface StoryShapeBlock {
  beat?: StoryBeat;
  x: number;
  y: number;
  width: number;
  height: number;
  radius?: number;
  /** Absent: stroke only. */
  fill?: StoryFill;
  shadowColor?: string;
  shadowBlur?: number;
  shadowOffsetY?: number;
  /** SVG path data, drawn instead of the rounded rect (x/y/width/height are then unused). */
  path?: string;
  stroke?: StoryStroke;
  transform?: StoryTransform;
  /** 0–1. */
  opacity?: number;
  /** SVG path data the shape is clipped to, in the shape's own coordinates. */
  clip?: string;
  /**
   * How it mixes with what is under it: "lighter" adds light (a laser's glow); the others are a selfie filter's
   * color treatment, which only works in `photoLayers` (the photo has to be on the same canvas). Absent: painted over.
   */
  composite?: "lighter" | "screen" | "soft-light" | "multiply" | "overlay";
}

/**
 * The celebration effects a guest switched on (lib/socialShare/celebrationEffects.ts), split by
 * where they sit in the picture: `behind` the design (lasers), `middle` over the design's shapes
 * but under its pictures and words (fireworks, confetti), `front` over everything (clapping hands).
 */
export interface StoryEffectLayers {
  behind: StoryShapeBlock[];
  middle: StoryShapeBlock[];
  front: StoryShapeBlock[];
}

export interface StoryImageBlock {
  src: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Rounded-corner clip. */
  radius?: number;
  /** false for the QR code: whole-module scaling, never blurred. */
  smoothing?: boolean;
  /** Radians, clockwise, about the image's own centre. */
  rotate?: number;
  /**
   * Fills the box without stretching, cropped to keep this point in view: 0–1 from the left and the top, as CSS
   * `object-fit: cover` with `object-position`. Absent: the picture is stretched to the box.
   */
  cover?: { x: number; y: number };
  /** Draws only this part of the file, in fractions of its size (a logo without its empty margins). Not with `cover`. */
  crop?: { x: number; y: number; width: number; height: number };
  /** SVG path data the picture is clipped to, in the picture's own coordinates. */
  clip?: string;
}

/** One window onto the selfie: the photo covers it, cropped. A filter may show the photo twice (a blurred backdrop, then the print). */
export interface StoryPhotoBlock {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Which part a tall photo keeps when it is cropped: 0 = its top, 0.5 = its middle (the default), 1 = its bottom. */
  focusY?: number;
  /** SVG path data the photo is clipped to; absent = the window itself. */
  clip?: string;
  transform?: StoryTransform;
  /** 0–1. */
  opacity?: number;
  /** Out of focus. Drawn very small and scaled up: canvas `filter` can't be relied on in Safari. */
  blur?: boolean;
}

/** The photo and its color treatment, in paint order. Both blend on one canvas, before any effect. */
export type StoryPhotoLayer = { photo: StoryPhotoBlock; shape?: never } | { shape: StoryShapeBlock; photo?: never };

/**
 * One picture. Drawn in this order: the photo (or `background` and `underlay`), `effects.behind`, the backdrop,
 * shapes, `effects.middle`, images, text, then `effects.front` — one renderer for every design and size
 * (lib/socialShare/storyCanvas.ts).
 */
export interface StoryRenderSpec {
  width: number;
  height: number;
  mirrorPreview: boolean;
  /** A selfie filter's photo windows and color treatment; absent = the photo fills the picture untouched. */
  photoLayers?: readonly StoryPhotoLayer[] | null;
  /** A funny filter drawn on the players' faces (lib/faceFilters), in place of the plain photo. Without a face, the photo. */
  faceArt?: FunnyFilterId | null;
  /** Painted when there is no photo (the ready-made designs). */
  background?: StoryFill | null;
  /** Pictures right on the background, under every shape (a bar's photo in its post, lib/promo/posts/). Not with a selfie. */
  underlay?: StoryImageBlock[];
  /**
   * Decoration behind everything else (a game theme's spotlights, field, letter tiles): painted after
   * the background, before `shapes`. Not content, so it may run outside the safe zone.
   */
  backdrop?: StoryBlocks | null;
  shapes?: StoryShapeBlock[];
  images?: StoryImageBlock[];
  textBlocks: StoryTextBlock[];
  /** The guest's celebration effects; absent or null = none (today's picture). */
  effects?: StoryEffectLayers | null;
}

/** The part of the photo in the picture, as shares of its width and height. */
export interface PhotoCrop {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FaceArtInput {
  filter: FunnyFilterId;
  source: CanvasImageSource;
  crop: PhotoCrop;
  width: number;
  height: number;
  mirrored: boolean;
  /** How many pixels wide to draw it. Absent: as many as the picture it goes on. */
  pixels?: number;
}

/** Draws a funny filter with the photo it sits on (lib/faceFilters/faceKit.ts). False: nobody to draw it on, and nothing drawn. */
export type FaceArtist = (context: CanvasRenderingContext2D, input: FaceArtInput) => boolean;

export interface StoryBlocks {
  shapes: StoryShapeBlock[];
  textBlocks: StoryTextBlock[];
}

export interface StoryShareFrameCaptureInput<FrameSource = unknown> {
  source: FrameSource;
  spec: StoryRenderSpec;
  /** Draws the spec's `faceArt`. */
  faceArtist?: FaceArtist | null;
  exportMirrored?: boolean;
  outputType?: string;
  quality?: number;
}

export interface StorySharePlatformAdapter<
  FrameSource = unknown,
  CameraSession = unknown
> {
  id: string;
  detectCapabilities: () => StoryShareCapabilitySnapshot;
  getCameraPermissionState: () => Promise<CameraPermissionState>;
  requestCameraSession: (facing: StoryCameraFacing, signal?: AbortSignal) => Promise<CameraSession>;
  /** More than one camera to flip between. Ask once a camera is open: before that, a browser may not say. */
  hasSecondCamera: () => Promise<boolean>;
  captureFrame: (input: StoryShareFrameCaptureInput<FrameSource>) => Promise<Blob>;
  /** A ready-made design: no photo, the spec's own background. */
  renderDesign: (spec: StoryRenderSpec) => Promise<Blob>;
  createShareFile: (input: StoryShareFileInput) => File;
  canShareFile: (file: File) => boolean;
  shareImage: (request: StoryShareRequest) => Promise<StorySharePipelineResult>;
  saveImage: (request: StorySaveImageRequest) => StorySaveImageResult;
  getExternalAppOptions: (
    capabilities?: Pick<
      StoryShareCapabilitySnapshot,
      "isIOS" | "isAndroid" | "instagramDeepLinkLikely" | "facebookDeepLinkLikely"
    >
  ) => StoryExternalAppOption[];
  openExternalApp: (option: StoryExternalAppOption) => StoryExternalAppOpenResult;
}
