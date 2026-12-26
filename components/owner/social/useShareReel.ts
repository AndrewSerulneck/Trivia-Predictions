"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReelInput, ReelScene } from "@/lib/promo/promoReelRender";
import { canMakeReel } from "@/lib/promo/promoReelSupport";
import { canShareStoryFile, createStoryShareFile } from "@/lib/socialShare/sharePipeline";

// Share to social's Reel: the live preview and the MP4 (docs/partner-social-promo-plan.md Phase 2). A Reel's only downloads are
// the video library (loaded on the first preview or Make Reel) and two small sound files, both cached by the browser.

export type ShareMedia = { blob: Blob; url: string; fileName: string; fileType: string; canShare: boolean };

type Reel =
  | { key: string; status: "making"; progress: number }
  | { key: string; status: "ready"; media: ShareMedia }
  | { key: string; status: "error"; unsupported: boolean };

const loadReelRenderer = () => import("@/lib/promo/promoReelRender");

const newAudioContext = (): AudioContext | null => {
  const Ctor = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  try {
    return Ctor ? new Ctor() : null;
  } catch {
    return null;
  }
};

export type ShareReelArgs = {
  open: boolean;
  /** Reel is the picked size. */
  picked: boolean;
  /** Changes with anything the Reel shows or plays. */
  reelKey: string;
  /** Null while there is nothing to make a Reel from. */
  input: ReelInput | null;
  fileName: string;
};

export const useShareReel = ({ open, picked, reelKey, input, fileName }: ShareReelArgs) => {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [reel, setReel] = useState<Reel | null>(null);
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const sceneRef = useRef<{ key: string; scene: Promise<ReelScene> } | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const [wasOpen, setWasOpen] = useState(open);

  // A closed sheet starts fresh next time (adjust-during-render, react-hooks/set-state-in-effect).
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) {
      setReel(null);
      setPreviewKey(null);
    }
  }

  const current = reel?.key === reelKey ? reel : null;
  const ready = current?.status === "ready" ? current.media : null;
  const previewing = picked && previewKey === reelKey;

  // Can this browser make video? Checked once, with nothing downloaded (lib/promo/promoReelSupport.ts).
  useEffect(() => {
    if (!open || supported !== null) return;
    let cancelled = false;
    void canMakeReel().then((ok) => {
      if (!cancelled) setSupported(ok);
    });
    return () => {
      cancelled = true;
    };
  }, [open, supported]);

  const url = reel?.status === "ready" ? reel.media.url : null;
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );

  const stop = useCallback(() => {
    const halt = stopRef.current;
    stopRef.current = null;
    halt?.();
  }, []);

  // A changed Reel (game, picture, music), another size or a closed sheet stops the preview and cancels a Reel being made: it
  // would no longer match what the partner picked.
  useEffect(
    () => () => {
      abortRef.current?.abort();
      abortRef.current = null;
      stop();
    },
    [open, picked, reelKey, stop],
  );

  /** One prepared Reel (pictures, fonts, sounds, layout, mix) per choice, shared by the preview and Make Reel. */
  const sceneFor = (key: string, from: ReelInput): Promise<ReelScene> => {
    if (sceneRef.current?.key === key) return sceneRef.current.scene;
    const scene = loadReelRenderer().then((renderer) => renderer.prepareReel(from));
    sceneRef.current = { key, scene };
    scene.catch(() => {
      if (sceneRef.current?.scene === scene) sceneRef.current = null;
    });
    return scene;
  };

  const play = async () => {
    if (!input) return;
    stop();
    // Made in the tap itself, before any await: iPhones only play sound started from a tap.
    const audio = newAudioContext();
    void audio?.resume().catch(() => undefined);
    const key = reelKey;
    let player: (() => void) | null = null;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      player?.();
      void audio?.close().catch(() => undefined);
      setPreviewKey((shown) => (shown === key ? null : shown));
    };
    stopRef.current = finish;
    setPreviewKey(key);
    try {
      const renderer = await loadReelRenderer();
      const scene = await sceneFor(key, input);
      const canvas = canvasRef.current;
      if (done || !canvas) return finish();
      player = await renderer.playReelPreview(scene, canvas, audio, finish);
      if (done) player();
    } catch {
      finish();
      setReel({ key, status: "error", unsupported: false });
    }
  };

  const make = async () => {
    if (!input) return;
    stop();
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const key = reelKey;
    setReel({ key, status: "making", progress: 0 });
    try {
      const renderer = await loadReelRenderer();
      const scene = await sceneFor(key, input);
      const blob = await renderer.encodeReel(scene, {
        signal: controller.signal,
        onProgress: (progress) =>
          setReel((shown) => (shown?.key === key && shown.status === "making" ? { ...shown, progress } : shown)),
      });
      if (controller.signal.aborted) throw new DOMException("Reel cancelled.", "AbortError");
      const file = createStoryShareFile({ blob, fileName, fileType: "video/mp4" });
      setReel({
        key,
        status: "ready",
        media: { blob, url: URL.createObjectURL(blob), fileName, fileType: "video/mp4", canShare: canShareStoryFile(file) },
      });
    } catch (error) {
      if (controller.signal.aborted) {
        // Left behind by a change: clear it so coming back to this choice offers Make Reel again.
        setReel((shown) => (shown?.key === key && shown.status === "making" ? null : shown));
      } else {
        setReel({ key, status: "error", unsupported: error instanceof Error && error.name === "ReelUnsupportedError" });
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  };

  return { supported, current, ready, previewing, canvasRef, play, stop, make };
};
