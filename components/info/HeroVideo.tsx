"use client";

import { useEffect, useRef, useState } from "react";

const play = (video: HTMLVideoElement): void => {
  video.muted = true;
  // Some browsers refuse autoplay until the first tap; play() may also be missing (tests).
  Promise.resolve()
    .then(() => video.play())
    .catch(() => {});
};

/** The hero's muted background video over its poster, faded in once it actually plays. */
export const HeroVideo = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    // Reduced motion: the poster stays; the video never plays.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    play(video);

    const onInteraction = () => {
      play(video);
      document.removeEventListener("touchstart", onInteraction);
      document.removeEventListener("click", onInteraction);
    };
    document.addEventListener("touchstart", onInteraction, { passive: true });
    document.addEventListener("click", onInteraction, { passive: true });
    return () => {
      document.removeEventListener("touchstart", onInteraction);
      document.removeEventListener("click", onInteraction);
    };
  }, []);

  return (
    <>
      <link rel="preload" as="image" href="/brand/hero-poster.jpg" fetchPriority="high" />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[url('/brand/hero-poster.jpg')] bg-cover bg-center" />
      <video
        ref={videoRef}
        aria-hidden
        className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
          playing ? "opacity-100" : "opacity-0"
        }`}
        src="/brand/hero-video-2-compressed.mp4"
        muted
        playsInline
        loop
        preload="auto"
        poster="/brand/hero-poster.jpg"
        onPlay={() => setPlaying(true)}
      />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-slate-950/70" />
    </>
  );
};
