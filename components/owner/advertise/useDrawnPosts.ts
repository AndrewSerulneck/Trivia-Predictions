"use client";

import { useEffect, useRef, useState } from "react";
import { renderPost } from "@/lib/promo/posts/postRender";
import type { AdvertisePost } from "@/lib/social/advertiseChoices";

// The next posts' pictures, drawn on the partner's own device from the facts the job will post with
// (docs/instagram-growth-plan.md Phase C4). One at a time, to keep a phone's memory low; a picture is redrawn only when its facts
// change.

/** `url` null: it couldn't be drawn. */
export type DrawnPost = { url: string | null };

export const pictureKey = (post: AdvertisePost): string => JSON.stringify(post.picture);

export const useDrawnPosts = (posts: readonly AdvertisePost[]): Record<string, DrawnPost> => {
  const [drawn, setDrawn] = useState<Record<string, DrawnPost>>({});
  const kept = useRef<Record<string, DrawnPost>>({});
  const allKey = JSON.stringify(posts.map(pictureKey));

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      for (const post of posts) {
        const key = pictureKey(post);
        if (kept.current[key]?.url) continue;
        let url: string | null = null;
        try {
          url = URL.createObjectURL((await renderPost(post.picture)).blob);
        } catch {
          // Said beside the post; it is drawn again from fresh facts when it goes out.
        }
        if (cancelled) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        kept.current = { ...kept.current, [key]: { url } };
        setDrawn(kept.current);
      }
    })();
    return () => {
      cancelled = true;
    };
    // allKey is every fact the pictures show.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allKey]);

  useEffect(
    () => () => {
      for (const { url } of Object.values(kept.current)) if (url) URL.revokeObjectURL(url);
      kept.current = {};
    },
    [],
  );

  return drawn;
};
