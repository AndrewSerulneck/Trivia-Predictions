"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { Camera, LayoutTemplate, RotateCcw, Image as ImageIcon, X } from "lucide-react";
import {
  createStoryShareAnalyticsId,
  trackStoryCameraPermissionResult,
  trackStoryCaptureCompleted,
  trackStoryShareOpened,
  type StoryShareAnalyticsContext,
} from "@/lib/analytics";
import { useNativeBackHandler } from "@/components/navigation/nativeBackButton";
import { APP_DOWNLOAD_URL } from "@/lib/appDownloadLink";
import type { FaceKit } from "@/lib/faceFilters/faceKit";
import { isFunnyFilter, type FunnyFilterId } from "@/lib/faceFilters/filters";
import { haptic } from "@/lib/haptics";
import { setScrollLock } from "@/lib/scrollLock";
import { celebrationEffectsKey, normalizeCelebrationEffects, type CelebrationEffect } from "@/lib/socialShare/celebrationEffects";
import type { CelebrationVideoInput } from "@/lib/socialShare/celebrationVideo";
import { loadChosenPhoto } from "@/lib/socialShare/chosenPhoto";
import { loadClipMaker } from "@/lib/socialShare/selfieClip";
import type { StoryRenderSpec, StorySharePictureKind } from "@/lib/socialShare/contracts";
import {
  SHARE_ANOTHER_PHOTO_LABEL,
  SHARE_CAPTURE_FAILED,
  SHARE_CHOOSE_PHOTO_LABEL,
  SHARE_NO_FACE,
  SHARE_PHOTO_FAILED,
  SHARE_PICTURE_FAILED,
  SHARE_RETAKE_LABEL,
  SHARE_USE_DESIGN_LABEL,
  SHARE_VENUE_LOADING,
  shareTagNudge,
} from "@/lib/socialShare/copyPresets";
import type { LiveView } from "@/lib/socialShare/livePicture";
import { DEFAULT_SELFIE_FILTER, SELFIE_FILTER_ORDER, type SelfieLookId } from "@/lib/socialShare/selfieFilters";
import {
  buildShareDesignAnimation,
  buildShareDesignSpec,
  readyMadeDesignsFor,
  type StoryShareDesign,
  type StoryShareSize,
} from "@/lib/socialShare/shareDesigns";
import { STORY_SHARE_GAME_TYPES, storyShareGame } from "@/lib/socialShare/shareGames";
import type { StorySharePipelineResult } from "@/lib/socialShare/sharePipeline";
import { snapshotStorySource } from "@/lib/socialShare/storyCanvas";
import { prepareStorySharePayload, type PreparedStorySharePayload } from "@/lib/socialShare/storyPayloads";
import { QuietButton } from "./QuietButton";
import { FilterTray } from "./FilterTray";
import { CameraControls, SelfieStage } from "./SelfieCamera";
import { SelfieReviewPicture } from "./SelfieReview";
import { ShareActionsSheet } from "./ShareActionsSheet";
import { ShareDesignsView } from "./ShareDesignsView";
import { ShareCaption, ShareDestinationRow } from "./ShareDestinations";
import { EffectChips, SizeAndMotion, VideoPanel, type StoryMotion } from "./SharePictureControls";
import { StoryShareStatusToast, type StoryShareStatusTone } from "./StoryShareStatusToast";
import { useCanMakeVideo, useCelebrationVideo } from "./useCelebrationVideo";
import { useFaceKit, usePhotoFaces } from "./useFaceKit";
import { useFilterTray } from "./useFilterTray";
import { useSelfieClip } from "./useSelfieClip";
import { useSelfiePicture, type SelfieDrawing, type SelfieSource } from "./useSelfiePicture";
import { useShareDestinations } from "./useShareDestinations";
import { useSharePictures } from "./useSharePictures";
import { useShutterTimer } from "./useShutterTimer";
import { useStoryCamera, type StoryCameraResult } from "./useStoryCamera";

/** The camera (then the finished selfie), or the ready-made designs. */
export type StoryShareMode = "selfie" | "designs";

interface StoryCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** What the player tapped on the win screen. */
  startWith?: StoryShareMode;
  title?: string;
  subtitle?: string;
  preparedStory?: PreparedStorySharePayload;
  /**
   * False while the launcher is still checking what the bar shows (9f.4): the pictures draw, but no
   * destination or caption copy runs until it settles.
   */
  venueReady?: boolean;
  /** The selfie's filters, first one on (lib/socialShare/selfieFiltersFor.ts). The usual three must be among them. */
  filters?: readonly SelfieLookId[];
}

const SCROLL_LOCK_OWNER = "story-capture-modal";
const FALLBACK_PAYLOAD_DATE = "2026-07-11T00:00:00.000Z";

const getDesignStatusCopy = (ready: boolean, failed: boolean): string => {
  if (failed && !ready) return "This picture couldn't be drawn. Try another design or a selfie.";
  return ready ? "No camera needed. Pick a design and share." : "Drawing your picture.";
};

const getShareStatusCopy = (sharing: boolean, result: StorySharePipelineResult | null): string | null => {
  if (sharing) return "Opening share sheet.";
  if (result?.status === "shared") return "Shared successfully.";
  if (result?.status === "canceled") return "Share canceled.";
  if (result?.status === "unsupported") return "Share sheet unavailable. Fallbacks are ready.";
  if (result?.status === "failed") return "Share failed. Fallbacks are ready.";
  return null;
};

const getShareToastTone = (sharing: boolean, result: StorySharePipelineResult | null): StoryShareStatusTone => {
  if (sharing) return "loading";
  if (result?.status === "shared") return "success";
  if (result?.status === "failed") return "error";
  return result ? "warning" : "idle";
};

const getStoryShareFileName = ({ payload }: PreparedStorySharePayload, size: StoryShareSize, video: boolean): string => {
  const game = `${storyShareGame(payload.gameType).fileSlug}${size === "post" ? "-post" : ""}`;
  const safeUsername = payload.username
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `hightop-${game}${safeUsername ? `-${safeUsername}` : ""}.${video ? "mp4" : "png"}`;
};

const buildAnalyticsContext = (
  { payload, templateVariant }: PreparedStorySharePayload,
  storyShareId: string,
  pictureKind: StorySharePictureKind,
  selfieFilter: SelfieLookId | null,
): StoryShareAnalyticsContext => ({
  storyShareId,
  pictureKind,
  selfieFilter,
  gameType: payload.gameType,
  venueId: payload.venueId,
  userId: payload.userId,
  templateVariant,
  finalRank: payload.finalRank ?? null,
  finalPoints: payload.finalPoints ?? null,
  correctRate: payload.correctRate ?? null,
  isChampion: payload.isChampion ?? null,
});

/**
 * The one share sheet. A selfie comes first and the camera opens at once (docs/instagram-growth-plan.md I1, A3), but
 * it is never required (I5): a photo from the phone takes the same filters, and the ready-made designs need neither.
 * The photo stays on the phone unless the player shares it (I6). The launcher mounts this only while it is open, so
 * every open starts fresh.
 */
export function StoryCaptureModal({
  isOpen,
  onClose,
  startWith = "selfie",
  title = "Victory story",
  subtitle = "Hightop Challenge",
  preparedStory,
  venueReady = true,
  filters: allFilters = SELFIE_FILTER_ORDER,
}: StoryCaptureModalProps) {
  const [storyShareId] = useState(() => createStoryShareAnalyticsId());
  const [mode, setMode] = useState<StoryShareMode>(startWith);
  // The photo that was taken or chosen; null while the camera is live.
  const [source, setSource] = useState<SelfieSource | null>(null);
  // Null until the player picks a filter or takes a photo: until then the camera may still move on to a funny one.
  const [chosenFilter, setFilter] = useState<SelfieLookId | null>(null);
  const [timerOn, setTimerOn] = useState(false);
  // What went wrong with the last photo.
  const [photoProblem, setPhotoProblem] = useState<string | null>(null);
  const [chosenSize, setSize] = useState<StoryShareSize>("story");
  // The ring films a clip instead of taking a picture.
  const [clipOn, setClipOn] = useState(false);
  const clip = useSelfieClip(() => setPhotoProblem(SHARE_CAPTURE_FAILED));
  const [chosenDesign, setChosenDesign] = useState<StoryShareDesign | null>(null);
  // The celebration effects the guest switched on (docs/share-win-celebration-plan.md): all off at open.
  const [effects, setEffects] = useState<CelebrationEffect[]>([]);
  const [motion, setMotion] = useState<StoryMotion>("still");
  // Bumped by "Try again" after a failed video, so the same choice is made afresh.
  const [videoAttempt, setVideoAttempt] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const photoRequestRef = useRef(0);
  const openedRef = useRef(false);
  const countedSourceRef = useRef<SelfieSource | null>(null);

  const inSelfie = mode === "selfie";
  // The finished clip; its filter and size were settled when it was made.
  const madeClip = inSelfie ? clip.made : null;
  const reviewing = inSelfie && (source !== null || madeClip !== null);
  // A clip is always a Story.
  const size: StoryShareSize = inSelfie && clipOn && source === null ? "story" : chosenSize;
  // The funny filters' tracker starts loading with the camera, for a player who gets one. The usual look shows meanwhile;
  // without a tracker the usual filters are all there is (G13).
  const firstFunny = allFilters.find(isFunnyFilter) ?? null;
  const faces = useFaceKit(isOpen && inSelfie && firstFunny !== null, firstFunny, () => {
    setFilter((current) => (current === null || isFunnyFilter(current) ? DEFAULT_SELFIE_FILTER : current));
  });
  const filters = useMemo(() => (faces.available ? allFilters : allFilters.filter((look) => !isFunnyFilter(look))), [allFilters, faces.available]);
  const filter = chosenFilter === null ? filters[0] : filters.includes(chosenFilter) ? chosenFilter : DEFAULT_SELFIE_FILTER;
  const filterRef = useRef(filter);
  useEffect(() => {
    filterRef.current = filter;
  }, [filter]);
  /** From now on only the player changes the filter. */
  const keepFilter = useCallback(() => setFilter((current) => current ?? filterRef.current), []);
  const funnyFilter = isFunnyFilter(filter) ? filter : null;
  const pictureKind: StorySharePictureKind = inSelfie ? (source?.kind ?? "selfie") : "design";

  const fallbackPreparedStory = useMemo(() => prepareStorySharePayload({
    gameType: STORY_SHARE_GAME_TYPES[0],
    venueId: "local-preview",
    venueName: null,
    userId: "local-user",
    username: "You",
    title,
    subtitle,
    finalRank: null,
    finalPoints: null,
    correctRate: null,
    isChampion: false,
    achievedAtIso: FALLBACK_PAYLOAD_DATE,
  }), [subtitle, title]);

  const basePreparedStory = preparedStory ?? fallbackPreparedStory;
  const activePreparedStory = useMemo(() => prepareStorySharePayload(basePreparedStory.payload, {
    templateVariant: basePreparedStory.templateVariant,
    size,
    mirrorPreview: basePreparedStory.renderSpec.mirrorPreview,
  }), [basePreparedStory, size]);

  // ── The pictures ──

  const readyMadeDesigns = readyMadeDesignsFor(basePreparedStory);
  const design = chosenDesign && readyMadeDesigns.includes(chosenDesign) ? chosenDesign : readyMadeDesigns[0];
  const effectsKey = celebrationEffectsKey(effects);
  const { pictures, failed: designsFailed } = useSharePictures(basePreparedStory, size, design, isOpen && mode === "designs", effects);
  const designPicture = pictures[design] ?? null;
  // Shown while a redraw with new effects is on its way, but never shared.
  const designReady = designPicture !== null && designPicture.effectsKey === effectsKey;

  const { mirrorPreview } = activePreparedStory.renderSpec;
  // The camera shows the picture without effects; the finished selfie has them. One object per look: a new one redraws.
  const liveSpecs = useMemo(
    () => new Map(allFilters.map((look): [SelfieLookId, StoryRenderSpec] => [look, buildShareDesignSpec(activePreparedStory, "selfie", size, { mirrorPreview, filter: look })])),
    [activePreparedStory, allFilters, mirrorPreview, size]
  );
  const { kit: faceKit, onTrouble: onFaceTrouble } = faces;
  // The last look the camera could draw, and a filter whose drawings didn't come: that one gives way, and can be tapped again.
  const drawableRef = useRef<SelfieLookId>(DEFAULT_SELFIE_FILTER);
  const [undrawable, setUndrawable] = useState<{ look: FunnyFilterId; instead: SelfieLookId } | null>(null);
  const onUndrawable = useCallback((look: FunnyFilterId) => {
    setUndrawable({ look, instead: reviewing || drawableRef.current === look ? DEFAULT_SELFIE_FILTER : drawableRef.current });
  }, [reviewing]);
  useEffect(() => {
    if (!funnyFilter) drawableRef.current = filter;
    if (!faceKit) return;
    let gone = false;
    void (async () => {
      if (funnyFilter) {
        await faceKit.prepare(funnyFilter);
        if (!gone) drawableRef.current = funnyFilter;
      }
      // Then a swipe either way finds its drawings here. If they don't come, choosing that filter asks again.
      const at = filters.indexOf(filter);
      for (const look of [filters[at + 1], filters[at - 1]]) {
        if (!gone && look && isFunnyFilter(look)) void faceKit.prepare(look).catch(() => undefined);
      }
    })().catch(() => {
      if (!gone && funnyFilter) onUndrawable(funnyFilter);
    });
    return () => {
      gone = true;
    };
  }, [faceKit, filter, filters, funnyFilter, onUndrawable]);
  const photoFaces = usePhotoFaces({
    kit: faceKit,
    source: inSelfie ? source : null,
    filter: funnyFilter,
    spec: liveSpecs.get(filter) ?? null,
    onTrouble: onFaceTrouble,
    onUndrawable,
  });
  const lookingForFaces = funnyFilter !== null && photoFaces === null;
  const people = photoFaces?.people ?? 0;
  const nobodyFound = madeClip ? isFunnyFilter(madeClip.look) && !madeClip.faceSeen : photoFaces !== null && people === 0;
  const photoFilter = nobodyFound ? DEFAULT_SELFIE_FILTER : madeClip?.look ?? filter;
  const faceArtist = photoFaces?.faceArtist ?? null;
  const selfieDrawing = useMemo<SelfieDrawing | null>(() => lookingForFaces ? null : {
    spec: buildShareDesignSpec(activePreparedStory, "selfie", size, {
      mirrorPreview,
      filter: photoFilter,
      effects: normalizeCelebrationEffects(effectsKey.split("+")),
      people,
    }),
    faceArtist,
  }, [activePreparedStory, effectsKey, faceArtist, lookingForFaces, mirrorPreview, people, photoFilter, size]);
  const selfie = useSelfiePicture(inSelfie ? source : null, selfieDrawing);

  const analytics = useMemo(
    () => buildAnalyticsContext(activePreparedStory, storyShareId, pictureKind, reviewing ? photoFilter : null),
    [activePreparedStory, photoFilter, pictureKind, reviewing, storyShareId]
  );
  const analyticsRef = useRef(analytics);
  useEffect(() => {
    analyticsRef.current = analytics;
  }, [analytics]);

  // Counted once per photo, when its first picture is drawn; a new filter or effect is the same photo.
  useEffect(() => {
    if (!selfie.picture || countedSourceRef.current === selfie.picture.source) return;
    countedSourceRef.current = selfie.picture.source;
    const { width, height } = selfie.picture.drawing.spec;
    trackStoryCaptureCompleted({ ...analyticsRef.current, imageWidth: width, imageHeight: height });
  }, [selfie.picture]);
  useEffect(() => {
    if (!madeClip) return;
    const { width, height } = madeClip.spec;
    trackStoryCaptureCompleted({ ...analyticsRef.current, imageWidth: width, imageHeight: height, resultReason: "clip" });
  }, [madeClip]);

  // ── The animated Story: a Story with at least one effect ──

  const videoSupported = useCanMakeVideo(isOpen);
  // For the players who get a funny filter; their usual looks can be filmed too.
  const canClip = videoSupported && firstFunny !== null;
  const motionAvailable = videoSupported && size === "story" && (mode === "designs" || source !== null);
  const animated = motionAvailable && motion === "animated" && effects.length > 0;
  const videoInput = useMemo<CelebrationVideoInput | null>(() => {
    if (!animated) return null;
    const chosen = normalizeCelebrationEffects(effectsKey.split("+"));
    if (inSelfie) {
      if (!source || lookingForFaces) return null;
      return { ...buildShareDesignAnimation(activePreparedStory, "selfie", "story", { mirrorPreview, filter: photoFilter, effects: chosen, people }), source: source.canvas, faceArtist };
    }
    // As useSharePictures draws the ready-made pictures.
    const prepared = prepareStorySharePayload(basePreparedStory.payload, { templateVariant: basePreparedStory.templateVariant, size: "story" });
    return { ...buildShareDesignAnimation(prepared, design, "story", { effects: chosen }), source: null };
    // videoAttempt: "Try again" makes a new input, so the video is made again.
  }, [activePreparedStory, animated, basePreparedStory, design, effectsKey, faceArtist, inSelfie, lookingForFaces, mirrorPreview, people, photoFilter, source, videoAttempt]); // eslint-disable-line react-hooks/exhaustive-deps
  const video = useCelebrationVideo(videoInput);

  // What Share hands over: the picture on screen, or (Animated) the video once it is made.
  const stillBlob = inSelfie ? (selfie.ready ? selfie.picture?.blob ?? null : null) : (designReady ? designPicture.blob : null);
  const shareBlob = madeClip ? madeClip.blob : animated ? (video.ready?.blob ?? null) : stillBlob;
  const sharesVideo = animated || madeClip !== null;
  const fileName = getStoryShareFileName(activePreparedStory, size, sharesVideo);
  const share = useShareDestinations({ isOpen, story: activePreparedStory, blob: shareBlob, fileName, video: sharesVideo, venueReady, analytics });
  const resetShare = share.reset;

  // ── Taking or choosing the photo ──

  const onCameraResult = useCallback((result: StoryCameraResult) => {
    if (result.opened) {
      trackStoryCameraPermissionResult({ ...analyticsRef.current, permissionState: "granted", usedCameraFallback: result.usedFallback });
      return;
    }
    const { code } = result.error;
    trackStoryCameraPermissionResult({
      ...analyticsRef.current,
      permissionState: code === "permission-denied" ? "denied" : code === "unsupported-browser" || code === "insecure-context" ? "unsupported" : "unknown",
      cameraErrorCode: code,
    });
  }, []);
  // It stays on under a selfie, so Retake is instant; a chosen photo doesn't need it.
  const camera = useStoryCamera(isOpen && inSelfie && source?.kind !== "photo", onCameraResult);
  const cameraFailed = camera.state === "denied" || camera.state === "unsupported" || camera.state === "error";

  const takePicture = useCallback(() => {
    if (!videoRef.current || camera.state !== "active") return;
    try {
      setSource({ kind: "selfie", canvas: snapshotStorySource(videoRef.current) });
      keepFilter();
      // A photo still being opened must not take this selfie's place.
      photoRequestRef.current += 1;
      setPhotoProblem(null);
      haptic("commit");
    } catch {
      // The camera is open but has no picture yet.
      setPhotoProblem(SHARE_CAPTURE_FAILED);
    }
  }, [camera.state, keepFilter]);
  // What the bar shows and the filter are part of a clip for good, so both must be here first.
  const canFilm = camera.state === "active" && venueReady && (funnyFilter === null || faceKit !== null);
  const faceKitRef = useRef(faceKit);
  useEffect(() => {
    faceKitRef.current = faceKit;
  });
  const prepareClip = async (funny: FunnyFilterId, kit: FaceKit): Promise<void> => {
    await kit.prepare(funny);
    if (faceKitRef.current === kit) return;
    // The tracker went away meanwhile, and a new one doesn't have these drawings.
    setPhotoProblem(SHARE_CAPTURE_FAILED);
    throw new Error("The tracker went away");
  };
  const startClip = () => {
    const spec = liveSpecs.get(filter);
    if (!canFilm || !spec) return setPhotoProblem(SHARE_CAPTURE_FAILED);
    keepFilter();
    // A photo still being opened must not take the clip's place.
    photoRequestRef.current += 1;
    setPhotoProblem(null);
    haptic("commit");
    clip.start({ look: filter, spec }, funnyFilter && faceKit ? prepareClip(funnyFilter, faceKit) : Promise.resolve());
  };
  const filming = clip.phase !== null;
  const cancelClip = clip.cancel;
  const cameraOn = camera.state === "active";
  // Nothing more is coming, and the way on is now a photo or a new try.
  useEffect(() => {
    if (filming && !cameraOn) cancelClip();
  }, [cameraOn, cancelClip, filming]);
  const timer = useShutterTimer(clipOn ? startClip : takePicture);
  const cancelTimer = timer.cancel;

  const pressShutter = () => {
    if (filming) clip.stop();
    else if (timer.count !== null) cancelTimer();
    else if (timerOn) {
      // The player is posing: nothing may change under them.
      keepFilter();
      timer.start();
    } else if (clipOn) startClip();
    else takePicture();
  };

  const toggleClip = () => {
    if (!clipOn) void loadClipMaker().catch(() => undefined);
    setClipOn(!clipOn);
    setPhotoProblem(null);
  };

  const choosePhoto = () => {
    cancelTimer();
    fileInputRef.current?.click();
  };

  const dropClip = clip.drop;
  const onPhotoChosen = async ({ currentTarget }: ChangeEvent<HTMLInputElement>) => {
    const file = currentTarget.files?.[0];
    // Choosing the same photo again must count as a choice.
    currentTarget.value = "";
    if (!file) return;
    photoRequestRef.current += 1;
    const request = photoRequestRef.current;
    try {
      const canvas = await loadChosenPhoto(file);
      if (request !== photoRequestRef.current) return;
      resetShare();
      setPhotoProblem(null);
      dropClip();
      setSource({ kind: "photo", canvas });
      keepFilter();
    } catch {
      if (request !== photoRequestRef.current) return;
      // Or the last share's "Copied…" would keep the line.
      resetShare();
      setPhotoProblem(SHARE_PHOTO_FAILED);
    }
  };

  /** Drops the photo or the clip, and any photo still being opened. */
  const dropPhoto = useCallback(() => {
    photoRequestRef.current += 1;
    cancelTimer();
    dropClip();
    setSource(null);
    setPhotoProblem(null);
    resetShare();
  }, [cancelTimer, dropClip, resetShare]);

  const wakeCamera = camera.wake;
  const backToCamera = useCallback(() => {
    dropPhoto();
    setMode("selfie");
    wakeCamera();
  }, [dropPhoto, wakeCamera]);

  const openDesigns = useCallback(() => {
    dropPhoto();
    setMode("designs");
  }, [dropPhoto]);

  // ── Choices about the picture. Each one makes a new picture, so what was said about the last one goes. ──

  const chooseFilter = useCallback((next: SelfieLookId) => {
    setFilter(next);
    if (next === filterRef.current) return;
    setUndrawable(null);
    haptic("selection");
    resetShare();
  }, [resetShare]);
  const tray = useFilterTray({ filters, filter, onChoose: chooseFilter, onHold: keepFilter, disabled: share.busy || filming, waitForRest: reviewing });
  const { place, moving } = tray;
  const clipTake = clip.take;
  // The ring already names another filter than the finished picture has: that picture can't be shared (R6).
  const passingBy = reviewing && tray.nearest !== filter;
  // Not under a moving finger, which would only choose it again.
  if (undrawable && !moving) {
    setUndrawable(null);
    if (undrawable.look === filter) setFilter(undrawable.instead);
  }
  const liveView = useCallback((): LiveView | null => {
    const { left, right, covered } = place();
    const spec = liveSpecs.get(left);
    return spec ? { left: spec, right: (right && liveSpecs.get(right)) ?? null, covered, clip: clipTake() } : null;
  }, [clipTake, liveSpecs, place]);

  const chooseDesign = useCallback((next: StoryShareDesign) => {
    setChosenDesign(next);
    resetShare();
  }, [resetShare]);

  const toggleEffect = useCallback((effect: CelebrationEffect) => {
    setEffects(normalizeCelebrationEffects(effects.includes(effect) ? effects.filter((on) => on !== effect) : [...effects, effect]));
    resetShare();
  }, [effects, resetShare]);

  const chooseMotion = useCallback((next: StoryMotion) => {
    setMotion(next);
    resetShare();
  }, [resetShare]);

  const chooseSize = useCallback((next: StoryShareSize) => {
    setSize(next);
    resetShare();
  }, [resetShare]);

  // ── The sheet itself ──

  const closeModal = onClose;

  useEffect(() => {
    setScrollLock(SCROLL_LOCK_OWNER, isOpen, "modal");
    return () => setScrollLock(SCROLL_LOCK_OWNER, false);
  }, [isOpen]);

  // Android's Back inside the app closes the sheet, the same as Escape…
  useNativeBackHandler("overlay", isOpen ? closeModal : null);
  // …but first steps back to where the player started, then from a finished selfie to the camera, then stops the
  // timer or the clip (registered later, so each wins over the one before).
  useNativeBackHandler("overlay", isOpen && mode !== startWith ? (startWith === "selfie" ? backToCamera : openDesigns) : null);
  useNativeBackHandler("overlay", isOpen && reviewing ? backToCamera : null);
  useNativeBackHandler("overlay", isOpen && timer.count !== null ? cancelTimer : null);
  useNativeBackHandler("overlay", isOpen && filming ? clip.cancel : null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeModal();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeModal, isOpen]);

  useEffect(() => {
    if (!isOpen || openedRef.current) return;
    openedRef.current = true;
    trackStoryShareOpened(analyticsRef.current);
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  const sharing = share.sharing;
  const showsPicture = !inSelfie || reviewing;
  const shareStatusCopy = getShareStatusCopy(sharing, share.result);
  const pictureProblem = reviewing && selfie.failed ? SHARE_PICTURE_FAILED : null;
  const problem = photoProblem ?? pictureProblem;
  // The camera view speaks only when something went wrong. While the video is made (or failed) its panel says so.
  const statusCopy = !showsPicture
    ? problem
    : share.hint ?? problem ?? (!venueReady ? SHARE_VENUE_LOADING : null) ?? (reviewing && nobodyFound && !shareStatusCopy ? SHARE_NO_FACE : null) ?? (animated && !video.ready
      ? null
      : shareStatusCopy ?? (inSelfie ? null : getDesignStatusCopy(designReady, designsFailed)));
  const statusIsAlert = Boolean((problem && statusCopy === problem) || share.result?.status === "failed" || (!inSelfie && designsFailed && !designPicture));
  const tagNudge = shareTagNudge(activePreparedStory.payload.venueName, activePreparedStory.payload.venueInstagram);

  const videoPanel = animated && !video.ready ? (
    <VideoPanel
      failed={video.failed}
      progress={video.progress}
      onCancel={() => chooseMotion("still")}
      onRetry={() => setVideoAttempt((attempt) => attempt + 1)}
    />
  ) : null;
  const videoUrl = madeClip ? madeClip.url : animated ? (video.ready?.url ?? null) : null;
  const sizeAndMotion = (
    <SizeAndMotion
      size={size}
      onSize={chooseSize}
      motionAvailable={motionAvailable}
      animated={animated}
      canAnimate={effects.length > 0}
      onMotion={chooseMotion}
      disabled={sharing}
    />
  );
  const useDesignButton = (
    <QuietButton onClick={openDesigns} disabled={sharing}>
      <LayoutTemplate className="h-4 w-4" aria-hidden="true" />
      {SHARE_USE_DESIGN_LABEL}
    </QuietButton>
  );

  return (
    <div className="tp-story-capture-modal fixed inset-0 z-[6200] bg-slate-950 text-white" role="dialog" aria-modal="true" aria-label="Share your win">
      <div className="tp-story-capture-shell mx-auto flex h-full min-h-0 w-full max-w-[30rem] flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 px-4 pb-3 pt-[max(env(safe-area-inset-top),12px)]">
          <div className="min-w-0">
            {inSelfie ? null : (
              <p className="mb-1 text-caption font-black uppercase leading-none tracking-[0.14em] text-cyan-100/80">Share your win</p>
            )}
            <h1 className="truncate text-xl font-black leading-tight text-white">{title}</h1>
          </div>
          <button
            type="button"
            onClick={closeModal}
            className="tp-player-hit-target tp-player-pressable tp-clean-button flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.08] text-white shadow-[0_8px_22px_rgba(0,0,0,0.32)] transition hover:bg-white/[0.12] "
            aria-label="Close sharing"
            title="Close"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <main className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-3 pb-3">
          {inSelfie ? (
            <>
              <SelfieStage
                state={camera.state}
                stream={camera.stream}
                mirrored={camera.mirrored}
                videoRef={videoRef}
                liveView={reviewing ? null : liveView}
                faceKit={faceKit}
                onFaceTrouble={onFaceTrouble}
                count={timer.count}
                drag={!madeClip && (reviewing || camera.state === "active") ? tray.pictureDrag : {}}
              >
                {/* Until a selfie is drawn, the camera's last frame stays; a chosen photo has none. */}
                {selfie.picture || madeClip || source?.kind === "photo" ? (
                  <SelfieReviewPicture url={selfie.picture?.url ?? null} videoUrl={videoUrl} alt={activePreparedStory.winLine}>
                    {videoPanel}
                  </SelfieReviewPicture>
                ) : null}
              </SelfieStage>
              {/* The row runs to both edges of the screen. */}
              {source ? <div className="-mx-3 shrink-0"><FilterTray tray={tray} /></div> : null}
              {source ? sizeAndMotion : null}
            </>
          ) : (
            <ShareDesignsView
              designs={readyMadeDesigns}
              design={design}
              pictures={pictures}
              size={size}
              alt={activePreparedStory.winLine}
              videoUrl={videoUrl}
              videoPanel={videoPanel}
              onChoose={chooseDesign}
              disabled={sharing}
            >
              {sizeAndMotion}
            </ShareDesignsView>
          )}
          {showsPicture ? (
            <>
              {madeClip ? null : <EffectChips effects={effects} onToggle={toggleEffect} disabled={sharing} />}
              <ShareCaption caption={activePreparedStory.shareText} onCopy={() => void share.copyCaption()} disabled={!share.canCopy} />
            </>
          ) : null}
          {share.fallbackOpen ? (
            <ShareActionsSheet
              imageBlob={passingBy ? null : shareBlob}
              fileName={fileName}
              shareResult={share.result}
              analyticsContext={analytics}
              onRetryNativeShare={() => void share.send()}
              sharing={sharing}
              onClose={share.closeFallback}
              linkShare={{
                title: activePreparedStory.headline,
                text: activePreparedStory.winLine,
                url: APP_DOWNLOAD_URL,
              }}
            />
          ) : null}
        </main>

        <footer className="shrink-0 border-t border-white/10 bg-slate-950/[0.92] px-4 pb-[max(env(safe-area-inset-bottom),14px)] pt-3 backdrop-blur">
          {!inSelfie || statusCopy ? (
            <p className="mb-2 min-h-[1.25rem] text-center text-sm font-bold leading-snug text-slate-300"><span role={statusIsAlert ? "alert" : "status"}>{statusCopy}</span></p>
          ) : null}
          {showsPicture ? (
            <>
              <div className="mb-3 empty:hidden">
                <StoryShareStatusToast tone={getShareToastTone(sharing, share.result)} message={shareStatusCopy} />
              </div>
              <div>
                <ShareDestinationRow onPick={(destination) => void share.pick(destination)} disabled={!share.canSend || passingBy} nudge={tagNudge} lead={inSelfie ? "instagram-story" : undefined} />
              </div>
              <div className="mt-1 flex justify-center gap-2">
                {reviewing ? (
                  <>
                    <QuietButton onClick={source?.kind === "photo" ? choosePhoto : backToCamera} disabled={sharing}>
                      {source?.kind === "photo" ? <ImageIcon className="h-4 w-4" aria-hidden="true" /> : <RotateCcw className="h-4 w-4" aria-hidden="true" />}
                      {source?.kind === "photo" ? SHARE_ANOTHER_PHOTO_LABEL : SHARE_RETAKE_LABEL}
                    </QuietButton>
                    {useDesignButton}
                  </>
                ) : (
                  <QuietButton onClick={backToCamera} disabled={sharing}>
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    Take a selfie instead
                  </QuietButton>
                )}
              </div>
            </>
          ) : cameraFailed ? (
            <div className="flex flex-col items-center gap-1">
              <button
                type="button"
                onClick={choosePhoto}
                className="tp-player-hit-target tp-player-pressable tp-clean-button inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-cyan-300 px-4 text-base font-black text-slate-950 transition hover:bg-cyan-200"
              >
                <ImageIcon className="h-5 w-5" aria-hidden="true" />
                {SHARE_CHOOSE_PHOTO_LABEL}
              </button>
              <div className="flex justify-center gap-2">
                {camera.state === "unsupported" ? null : (
                  <QuietButton onClick={() => void camera.start()}>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Try again
                  </QuietButton>
                )}
                {useDesignButton}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="-mx-4">
                <FilterTray tray={tray} shutter={{
                  ready: clipOn ? canFilm || filming : camera.state === "active",
                  counting: timer.count !== null,
                  clip: !clipOn ? "off" : clip.phase === null ? "ready" : clip.phase === "filming" ? "on" : "starting",
                  onPress: pressShutter,
                }} />
              </div>
              <CameraControls
                ready={camera.state === "active"}
                counting={timer.count !== null}
                timerOn={timerOn}
                canFlip={camera.canFlip}
                filming={filming}
                canClip={canClip}
                clipOn={clipOn}
                onClip={toggleClip}
                onTimer={() => setTimerOn((on) => !on)}
                onFlip={() => void camera.flip()}
                onPhoto={choosePhoto}
                onDesign={openDesigns}
              />
            </div>
          )}
          {/* The photo is opened in the browser and drawn there; it is never uploaded. */}
          <input ref={fileInputRef} type="file" accept="image/*" onChange={(event) => void onPhotoChosen(event)} className="hidden" tabIndex={-1} aria-hidden="true" />
        </footer>
      </div>
    </div>
  );
}
