"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { FIRE_TV_APP_NAME } from "@/lib/tvApp";

// The "On your TVs" section of /info (docs/info-page-fire-tv-plan.md Phase 2). Only advertise TV screens that are
// switched on in production (plan D6): trivia, the between-games carousel, pre-game, Venue Home.

const SLIDE_MS = 4000;

// Store screenshots with demo data only (scripts/build-info-tv-images.cjs). 1280 px, served as-is: already small.
const SLIDES = [
  { src: "/info/tv/tv-question.webp", alt: "A Live Trivia question on the big screen" },
  { src: "/info/tv/tv-leaderboard.webp", alt: "The leaderboard and winner on the big screen" },
  { src: "/info/tv/tv-pregame.webp", alt: "A Live Trivia countdown with a QR code to join" },
  { src: "/info/tv/tv-venue-home.webp", alt: "A venue's home screen with a QR code to join" },
];

const POINTS = [
  { title: "Live Trivia on the big screen", body: "Questions, answers and the leaderboard, for the whole room." },
  { title: "Sports between games", body: "Pick 'Em board, live scores, leaderboard and prizes on rotation." },
  { title: "Every screen recruits", body: "A QR code on screen turns watchers into players." },
];

const STEPS = ["Plug in a Fire TV Stick", `Open ${FIRE_TV_APP_NAME}`, "Scan to connect"];

/** Index of the slide on screen. Holds still for reduced motion and while the tab is hidden. */
const useSlideshow = (count: number): number => {
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
    let timer: ReturnType<typeof setInterval> | null = null;
    const stop = () => {
      if (timer !== null) clearInterval(timer);
      timer = null;
    };
    const start = () => {
      if (timer === null) timer = setInterval(() => setActive((i) => (i + 1) % count), SLIDE_MS);
    };
    const sync = () => (document.visibilityState === "hidden" ? stop() : start());
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [count]);

  return active;
};

export const TvShowcase = () => {
  const active = useSlideshow(SLIDES.length);

  return (
    <section id="tv" className="scroll-mt-16 px-5 py-20 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <div className="htm-reveal mx-auto max-w-4xl text-center" data-reveal>
          <div className="mb-4 text-xs font-black uppercase tracking-widest text-cyan-400">Fire TV</div>
          <h2 className="text-balance text-3xl font-black leading-tight text-white sm:text-4xl">
            Your TV hosts. <span className="htm-grad">Their phones play.</span>
          </h2>
        </div>

        <div className="mt-12 grid items-center gap-12 lg:mt-16 lg:grid-cols-[3fr_2fr] lg:gap-16">
          {/* A TV drawn in Tailwind with a phone beside it. From md up the phone stands in its own lane and only just overlaps
              the TV's edge, so it never covers a QR code on screen. */}
          <div className="htm-reveal relative mx-auto w-full max-w-2xl pb-2 md:pb-8 md:pr-24 lg:pr-28" data-reveal>
            <div className="rounded-2xl border border-white/15 bg-slate-800 p-2 shadow-2xl shadow-black/60 sm:rounded-3xl sm:p-3">
              <div className="relative aspect-video overflow-hidden rounded-lg bg-black sm:rounded-xl">
                {SLIDES.map((slide, i) => (
                  <div
                    key={slide.src}
                    data-tv-slide
                    aria-hidden={i !== active}
                    className={`absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none ${i === active ? "opacity-100" : "opacity-0"}`}
                  >
                    <Image
                      src={slide.src}
                      alt={slide.alt}
                      fill
                      unoptimized
                      loading="lazy"
                      sizes="(min-width: 1024px) 640px, 90vw"
                      className="object-cover"
                    />
                  </div>
                ))}
              </div>
            </div>
            <div className="mx-auto h-3 w-1/5 bg-slate-700 sm:h-4" />
            <div className="mx-auto h-1.5 w-2/5 rounded-full bg-slate-700" />

            <div className="mx-auto mt-8 w-28 rounded-3xl border border-white/20 bg-slate-800 p-1.5 shadow-xl shadow-black/60 md:absolute md:bottom-0 md:right-0 md:mt-0 md:w-28 lg:w-32">
              <Image
                src="/info/live-trivia-question.png"
                alt="The same question on a guest's phone"
                width={750}
                height={1484}
                loading="lazy"
                sizes="128px"
                className="aspect-[9/16] w-full rounded-2xl object-cover object-top"
              />
            </div>
          </div>

          <ul className="htm-reveal flex flex-col gap-7" data-reveal>
            {POINTS.map((point) => (
              <li key={point.title} className="border-l-2 border-cyan-400/60 pl-5">
                <h3 className="text-xl font-black text-white">{point.title}</h3>
                <p className="mt-1 text-base leading-relaxed text-slate-400">{point.body}</p>
              </li>
            ))}
          </ul>
        </div>

        <ol className="htm-reveal mx-auto mt-16 grid max-w-md gap-4 lg:max-w-5xl lg:grid-cols-3" data-reveal>
          {STEPS.map((step, i) => (
            <li key={step} className="flex items-center gap-4 rounded-2xl border border-white/8 bg-white/3 px-5 py-4">
              <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-cyan-400/30 bg-cyan-400/10 text-lg font-black text-cyan-400">
                {i + 1}
              </span>
              <span className="text-base font-bold text-white">{step}</span>
            </li>
          ))}
        </ol>

        <p className="mt-6 text-center text-sm text-slate-400">
          Fire TV Stick sold separately. No Fire TV? Any TV with a web browser works.
        </p>
      </div>
    </section>
  );
};
