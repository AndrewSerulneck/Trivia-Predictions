"use client";

import type { ReactNode } from "react";

/** The finished selfie, over the camera it came from. Empty until it is drawn. */
export const SelfieReviewPicture = ({ url, videoUrl, alt, children }: { url: string | null; videoUrl: string | null; alt: string; children?: ReactNode }) => (
  <div className="absolute inset-0 z-[5] overflow-hidden rounded-[32px] bg-slate-950">
    {videoUrl ? (
      <video key={videoUrl} src={videoUrl} poster={url ?? undefined} autoPlay loop muted playsInline aria-label={alt} className="h-full w-full object-contain" />
    ) : url ? (
      <img src={url} alt={alt} draggable={false} className="h-full w-full object-contain" />
    ) : null}
    {children}
  </div>
);
