"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  trackStoryShareAttempted,
  trackStoryShareCompleted,
  trackStoryShareFallbackUsed,
  type StoryShareAnalyticsContext,
} from "@/lib/analytics";
import { copyText } from "@/lib/copyText";
import { haptic } from "@/lib/haptics";
import { isNativeApp, openInSystemBrowser } from "@/lib/nativeApp";
import { canShareImageNatively } from "@/lib/nativeImageShare";
import { getInstagramStorySupport, NO_INSTAGRAM_STORY, shareToInstagramStory, type InstagramStorySupport } from "@/lib/nativeInstagramStories";
import {
  SHARE_CAPTION_COPIED,
  SHARE_CAPTION_COPY_FAILED,
  SHARE_DESTINATION_COPY,
} from "@/lib/socialShare/copyPresets";
import { webStoryPlatform } from "@/lib/socialShare/platform/webStoryPlatform";
import { planShareDestination, xIntentUrl, type ShareDestination } from "@/lib/socialShare/shareDestinations";
import type { StorySharePipelineResult } from "@/lib/socialShare/sharePipeline";
import type { PreparedStorySharePayload } from "@/lib/socialShare/storyPayloads";

type SendState = "idle" | "sharing" | "shared" | "fallback";

/** A new tab for x.com. `noopener` in the features string makes window.open return null even on success, so sever the opener by hand instead. */
const openInNewTab = (url: string): boolean => {
  const tab = window.open(url, "_blank");
  if (tab) tab.opener = null;
  return tab !== null;
};

interface ShareDestinationsInput {
  isOpen: boolean;
  story: PreparedStorySharePayload;
  /** What is handed over: the picture, or the animated Story. Null while it is being drawn. */
  blob: Blob | null;
  fileName: string;
  video: boolean;
  /** False until what the bar shows is settled (9f.4): nothing is sent or copied before that. */
  venueReady: boolean;
  analytics: StoryShareAnalyticsContext;
}

/** One tap per app (native-app plan Phase 9d; the rules are pure in lib/socialShare/shareDestinations.ts). */
export const useShareDestinations = ({ isOpen, story, blob, fileName, video, venueReady, analytics }: ShareDestinationsInput) => {
  const sendPendingRef = useRef(false);
  // A ref, set before anything else: a second tap in the same frame can't see state set by the first.
  const busyRef = useRef(false);
  const [sendState, setSendState] = useState<SendState>("idle");
  const [result, setResult] = useState<StorySharePipelineResult | null>(null);
  const [fallbackOpen, setFallbackOpen] = useState(false);
  // What the sheet says after a destination or the copy button is tapped.
  const [hint, setHint] = useState<string | null>(null);
  // Mirrors busyRef so the row and the copy button show disabled while a tap is running.
  const [busy, setBusy] = useState(false);
  // In the app: this build has the Instagram Stories plugin and Instagram is installed, and whether the
  // plugin also takes a video (share-win plan Phase 3). Asked once per open.
  const [instagramStory, setInstagramStory] = useState<InstagramStorySupport>(NO_INSTAGRAM_STORY);
  const { shareText, headline } = story;
  const instagram = story.payload.venueInstagram;

  // In the app only (zero work on the website): one bridge call per open.
  useEffect(() => {
    if (!isOpen || !isNativeApp()) return;
    let canceled = false;
    void getInstagramStorySupport().then((support) => {
      if (!canceled) setInstagramStory(support);
    });
    return () => {
      canceled = true;
    };
  }, [isOpen]);

  const send = useCallback(async (destination: ShareDestination = "more"): Promise<StorySharePipelineResult | null> => {
    if (sendPendingRef.current) return null;
    sendPendingRef.current = true;
    try {
      if (!blob || sendState === "sharing") return null;
      setSendState("sharing");
      setResult(null);
      trackStoryShareAttempted(analytics);

      const outcome = await webStoryPlatform.shareImage({ blob, fileName, title: headline, text: shareText });

      setResult(outcome);
      trackStoryShareCompleted({
        ...analytics,
        shareStatus: outcome.status,
        fallbackRecommended: outcome.fallbackRecommended,
        resultReason: outcome.reason ? `${destination}: ${outcome.reason}` : destination,
      });
      if (outcome.status === "shared") {
        setSendState("shared");
        setFallbackOpen(false);
        return outcome;
      }
      setSendState("fallback");
      // A dismissed share sheet needs no rescue panel: the destinations row is still right there.
      setFallbackOpen(outcome.status !== "canceled");
      return outcome;
    } finally {
      sendPendingRef.current = false;
    }
  }, [analytics, blob, fileName, headline, sendState, shareText]);

  /** The picture changed: what was said about the last one no longer holds. */
  const reset = useCallback(() => {
    setSendState("idle");
    setResult(null);
    setFallbackOpen(false);
    setHint(null);
  }, []);

  const copyCaption = useCallback(async () => {
    if (busyRef.current || !venueReady) return;
    haptic("selection");
    const copied = await copyText(shareText);
    setHint(copied ? SHARE_CAPTION_COPIED : SHARE_CAPTION_COPY_FAILED);
  }, [shareText, venueReady]);

  const pick = useCallback(async (destination: ShareDestination) => {
    if (busyRef.current || !venueReady || !blob || sendState === "sharing") return;
    busyRef.current = true;
    setBusy(true);
    try {
      const file = webStoryPlatform.createShareFile({ blob, fileName });
      const plan = planShareDestination(destination, {
        instagramStoryDirect: instagramStory.picture,
        instagramStoryVideoDirect: instagramStory.video,
        canSharePicture: webStoryPlatform.canShareFile(file) || canShareImageNatively(),
        inApp: isNativeApp(),
        video,
        instagram,
      });
      haptic("selection");
      // Started inside the tap, before any await: browsers allow a clipboard write (and the share
      // sheet) only from a tap.
      const copied = plan.copyCaption ? copyText(shareText) : Promise.resolve(true);
      setHint(null);

      if (plan.action === "download") {
        const saved = webStoryPlatform.saveImage({ blob, fileName });
        trackStoryShareFallbackUsed({ ...analytics, fallbackMode: "download", resultReason: `${destination}: ${saved.reason ?? saved.status}` });
        setHint(saved.status === "saved" ? plan.hint : `Couldn't save the ${video ? "video" : "picture"}. Try More instead.`);
        return;
      }
      if (plan.action === "x-intent") {
        const url = xIntentUrl(shareText);
        const opened = isNativeApp() ? await openInSystemBrowser(url) : openInNewTab(url);
        trackStoryShareFallbackUsed({ ...analytics, fallbackMode: "copy-only", resultReason: `${destination}: ${opened ? "opened" : "blocked"}` });
        setHint(opened ? plan.hint : "Couldn't open X. Try More instead.");
        return;
      }
      if (plan.action === "instagram-story-native") {
        trackStoryShareAttempted(analytics);
        // Our copy lands first; on iPhone the plugin's picture (or video) then replaces the pasteboard and
        // carries the caption + link along in the same item (9f.2), so Paste in the link sticker still has it.
        const captionCopied = await copied;
        const outcome = await shareToInstagramStory(blob, { caption: shareText, fileName });
        trackStoryShareFallbackUsed({ ...analytics, fallbackMode: "deep-link", externalAppTarget: "instagram", resultReason: `${destination}: ${outcome}` });
        if (outcome === "opened") {
          setHint(captionCopied ? plan.hint : SHARE_CAPTION_COPY_FAILED);
          return;
        }
        // Instagram was removed since the sheet opened, or the plugin failed. The share sheet can't open
        // now (the awaits above spent the tap; WKWebView refuses it), so the next tap does, on More.
        // A failed video keeps the one-tap picture; a failed picture (or a removed Instagram) drops both.
        setInstagramStory(video && outcome === "failed" ? (current) => ({ ...current, video: false }) : NO_INSTAGRAM_STORY);
        setHint(plan.failHint ?? SHARE_DESTINATION_COPY["instagram-story"].directFailed);
        return;
      }
      const outcome = await send(destination);
      // No share sheet at all (most desktops): the "Share options" panel takes over, so no app hint.
      if (!outcome || outcome.status === "unsupported" || outcome.status === "failed") return;
      const sheetPlan = planShareDestination(destination, { instagramStoryDirect: false, canSharePicture: true, inApp: isNativeApp(), video, instagram });
      setHint(plan.copyCaption && !(await copied) ? SHARE_CAPTION_COPY_FAILED : sheetPlan.hint);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [analytics, blob, fileName, instagram, instagramStory, send, sendState, shareText, venueReady, video]);

  return {
    sharing: sendState === "sharing",
    /** From the tap until the picture is handed over, whichever way it goes. */
    busy: busy || sendState === "sharing",
    result,
    hint,
    canSend: venueReady && blob !== null && sendState !== "sharing" && !busy,
    canCopy: venueReady && !busy,
    fallbackOpen: fallbackOpen && blob !== null,
    closeFallback: useCallback(() => setFallbackOpen(false), []),
    pick,
    send,
    copyCaption,
    reset,
  };
};
