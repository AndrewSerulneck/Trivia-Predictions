"use client";

import { useEffect, useRef, useState } from "react";
import { renderPost, type RenderPostInput } from "@/lib/promo/posts/postRender";
import type { PostStyleId } from "@/lib/promo/posts/postTypes";
import { canShareStoryFile, createStoryShareFile } from "@/lib/socialShare/sharePipeline";

// Share to social's three finished pictures, one per style (docs/instagram-growth-plan.md Phase B4). Drawn on the partner's own
// device, one at a time to keep a phone's memory low, the picked one first. A picture is redrawn only when its `key`
// changes, or on Try again when the bar's logo or photo is missing from it.

export type PictureJob = { style: PostStyleId; key: string; post: RenderPostInput };
export type SharePicture = { key: string; blob: Blob; url: string; canShare: boolean; missing: boolean; attempt: number };

type Pictures = Partial<Record<PostStyleId, SharePicture>>;

/** The picture shows `key`, and wasn't left without the bar's logo or photo by an earlier try. */
export const isCurrentPicture = (picture: SharePicture | null, key: string | undefined, attempt: number): boolean =>
  picture !== null && picture.key === key && (!picture.missing || picture.attempt === attempt);

/** `jobs`: null while there is nothing to draw. A changed `attempt` tries again the pictures that failed or have something missing. */
export const useSharePictures = (jobs: readonly PictureJob[] | null, picked: PostStyleId, attempt: number) => {
  const [pictures, setPictures] = useState<Pictures>({});
  const [failedKeys, setFailedKeys] = useState<readonly string[]>([]);
  const drawn = useRef<Pictures>({});
  const allKey = jobs ? JSON.stringify([attempt, jobs.map((job) => job.key)]) : "";

  useEffect(() => {
    if (!jobs) return;
    let cancelled = false;
    const inTurn = [...jobs].sort((a, b) => Number(b.style === picked) - Number(a.style === picked));
    const timer = window.setTimeout(async () => {
      setFailedKeys([]);
      for (const { style, key, post } of inTurn) {
        if (isCurrentPicture(drawn.current[style] ?? null, key, attempt)) continue;
        try {
          const { blob, missing } = await renderPost(post);
          if (cancelled) return;
          const file = createStoryShareFile({ blob, fileName: "preview.jpg", fileType: "image/jpeg" });
          const old = drawn.current[style]?.url;
          drawn.current = { ...drawn.current, [style]: { key, blob, url: URL.createObjectURL(blob), canShare: canShareStoryFile(file), missing, attempt } };
          setPictures(drawn.current);
          if (old) URL.revokeObjectURL(old);
        } catch {
          if (cancelled) return;
          setFailedKeys((current) => [...current, key]);
        }
      }
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // allKey captures every input the pictures show; which one is drawn first doesn't redraw them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allKey]);

  useEffect(
    () => () => {
      for (const picture of Object.values(drawn.current)) URL.revokeObjectURL(picture.url);
      drawn.current = {};
    },
    [],
  );

  return { pictures, failedKeys };
};
