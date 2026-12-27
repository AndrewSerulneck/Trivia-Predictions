"use client";

import { ImageOff } from "lucide-react";
import { pictureKey, useDrawnPosts } from "@/components/owner/advertise/useDrawnPosts";
import { outlineButton } from "@/components/owner/social/shareUi";
import { HightopLoader } from "@/components/ui/HightopLoader";
import { ADVERTISE_COPY as COPY, SOCIAL_POST_COPY } from "@/lib/promo/promoCopy";
import type { AdvertisePost } from "@/lib/social/advertiseChoices";

// The posts that are coming, as they will look (docs/instagram-growth-plan.md Phase C4): picture, when, what and where, and
// Skip once posting is on. `large` is the one first post, shown before turning it on.

const ASPECT = { post: "aspect-[4/5]", story: "aspect-[9/16]" } as const;

export const AdvertisePosts = ({
  posts,
  large = false,
  busy = false,
  onSkip,
}: {
  posts: readonly AdvertisePost[];
  large?: boolean;
  busy?: boolean;
  onSkip?: (postId: string) => void;
}) => {
  const drawn = useDrawnPosts(posts);
  return (
    <ul className="space-y-3">
      {posts.map((post) => {
        const picture = drawn[pictureKey(post)];
        const where = post.providers.map((provider) => SOCIAL_POST_COPY.providers[provider]).join(", ");
        const frame = large ? (post.format === "story" ? "w-full max-w-[15rem]" : "w-full max-w-[20rem]") : "w-24 shrink-0";
        return (
          <li key={post.id} className={large ? "flex flex-col items-center gap-2 rounded-2xl bg-ht-elevated p-3" : "flex items-center gap-3"}>
            <div className={frame}>
              {picture?.url ? (
                <img src={picture.url} alt={`${post.title} ${SOCIAL_POST_COPY.formats[post.format].toLowerCase()}`} className="h-auto w-full rounded-lg shadow-ht-card" />
              ) : (
                <span className={`flex w-full items-center justify-center rounded-lg bg-ht-elevated ${ASPECT[post.format]}`}>
                  {picture ? <ImageOff aria-label={COPY.drawFailed} className="h-6 w-6 text-ht-muted" /> : <HightopLoader size="sm" />}
                </span>
              )}
            </div>
            <div className={`min-w-0 ${large ? "text-center" : "flex-1"}`}>
              <p className="text-sm font-black text-ht-primary">{post.when}</p>
              <p className="text-xs font-semibold text-ht-muted">
                {post.title} · {SOCIAL_POST_COPY.formats[post.format]} · {where}
              </p>
            </div>
            {onSkip ? (
              <button type="button" disabled={busy} onClick={() => onSkip(post.id)} aria-label={`${COPY.skip} ${post.title}, ${post.when}`} className={`${outlineButton} shrink-0`}>
                {COPY.skip}
              </button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
};
