"use client";

import Image from "next/image";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Callout, GameShowcase, ShowcaseShot } from "@/components/info/infoContent";

// One game's full view on /info (docs/info-page-redesign-plan.md "Game detail view"): the browser's own modal
// <dialog>, so Esc, focus and the phone's back gesture behave. Full screen on phones, a centered window on computers.
// Buttons carry `!` on border, radius and weight: app/globals.css styles every bare button (border, 12px corners,
// weight 600) with more specificity than one Tailwind class.

/** Numbered top to bottom on a portrait shot, left to right on a landscape one, so the list reads like the picture. */
const ordered = (shot: ShowcaseShot): Callout[] =>
  [...shot.callouts].sort((a, b) => (shot.wide ? a.x - b.x : a.y - b.y));

/** The screenshot with a numbered dot on each callout's spot. SVG positions in % with no viewBox, so dots keep their size. */
const Picture = ({ shot, callouts }: { shot: ShowcaseShot; callouts: Callout[] }) => (
  <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-black shadow-2xl shadow-black/60">
    <Image
      src={shot.src}
      alt={shot.alt}
      width={shot.width}
      height={shot.height}
      sizes={shot.wide ? "(min-width: 768px) 800px, 100vw" : "(min-width: 768px) 280px, 260px"}
      className="block h-auto w-full"
    />
    <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
      {callouts.map((c, i) => (
        <g key={c.label}>
          <circle cx={`${c.x}%`} cy={`${c.y}%`} r="19" className="fill-cyan-400/30" />
          <circle cx={`${c.x}%`} cy={`${c.y}%`} r="13" strokeWidth="2" className="fill-cyan-400 stroke-slate-950" />
          <text
            x={`${c.x}%`}
            y={`${c.y}%`}
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-slate-950 text-footnote font-black"
          >
            {i + 1}
          </text>
        </g>
      ))}
    </svg>
  </div>
);

const CalloutList = ({ callouts, wide }: { callouts: Callout[]; wide: boolean }) => (
  <ol className={wide ? "grid gap-3 sm:grid-cols-3" : "flex flex-col gap-3"}>
    {callouts.map((c, i) => (
      <li key={c.label} className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
        <span
          aria-hidden
          className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-cyan-400 text-footnote font-black text-slate-950"
        >
          {i + 1}
        </span>
        <div>
          <p className="mb-1 text-base font-black text-white">{c.label}</p>
          <p className="text-sm leading-relaxed text-slate-400">{c.description}</p>
        </div>
      </li>
    ))}
  </ol>
);

/** Two-dot switcher for games with two pictures. Each dot is named by its picture's alt text. */
const ShotSwitcher = ({ shots, current, onPick }: { shots: readonly ShowcaseShot[]; current: number; onPick: (i: number) => void }) =>
  shots.length < 2 ? null : (
    <div className="mt-3 flex justify-center">
      {shots.map((s, i) => (
        <button
          key={s.src}
          type="button"
          aria-label={s.alt}
          aria-pressed={i === current}
          onClick={() => onPick(i)}
          className="flex h-11 w-11 items-center justify-center !rounded-full !border-0 bg-transparent p-0"
        >
          <span className={`block h-2.5 rounded-full transition-all ${i === current ? "w-7 bg-cyan-400" : "w-2.5 bg-white/30"}`} />
        </button>
      ))}
    </div>
  );

/** Keyed by game in GameDetail, so the picture choice and scroll position start fresh for each game. */
const DetailBody = ({ game, titleId }: { game: GameShowcase; titleId: string }) => {
  const [current, setCurrent] = useState(0);
  const shot = game.shots[current] ?? game.shots[0];
  const callouts = ordered(shot);
  const title = (
    <div>
      <h2 id={titleId} className="mb-3 text-3xl font-black leading-tight text-white">
        {game.name}
      </h2>
      <p className="text-base leading-relaxed text-slate-300">{game.description}</p>
    </div>
  );

  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-6 md:px-10 md:py-8">
      {shot.wide ? (
        <div className="flex flex-col gap-6">
          {title}
          {(shot.heading || shot.blurb) && (
            <div>
              {shot.heading && <h3 className="mb-2 text-xl font-black text-white">{shot.heading}</h3>}
              {shot.blurb && <p className="text-base leading-relaxed text-slate-400">{shot.blurb}</p>}
            </div>
          )}
          <div>
            <Picture shot={shot} callouts={callouts} />
            <ShotSwitcher shots={game.shots} current={current} onPick={setCurrent} />
          </div>
          <CalloutList callouts={callouts} wide />
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-[280px_minmax(0,1fr)] md:gap-x-10">
          <div className="md:col-start-2">{title}</div>
          <div className="mx-auto w-full max-w-[260px] md:col-start-1 md:row-span-2 md:row-start-1 md:max-w-none">
            <Picture shot={shot} callouts={callouts} />
            <ShotSwitcher shots={game.shots} current={current} onPick={setCurrent} />
          </div>
          <div className="md:col-start-2">
            <CalloutList callouts={callouts} wide={false} />
          </div>
        </div>
      )}
    </div>
  );
};

const NAV_BUTTON =
  "inline-flex min-h-11 min-w-0 items-center gap-2 !rounded-full !border !border-white/15 bg-transparent px-4 text-sm !font-black text-white transition-colors hover:!border-white/40 hover:bg-white/10";

interface GameDetailProps {
  /** The tab's games, for prev/next. */
  games: readonly GameShowcase[];
  /** The open game's place in `games`, or null when closed. */
  index: number | null;
  /** The tab's name, shown small above the game. */
  groupLabel: string;
  onNavigate: (index: number) => void;
  onClose: () => void;
}

export const GameDetail = ({ games, index, groupLabel, onNavigate, onClose }: GameDetailProps) => {
  const ref = useRef<HTMLDialogElement>(null);
  const game = index === null ? null : games[index];
  const isOpen = game !== null && game !== undefined;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal?.();
    if (!isOpen && dialog.open) dialog.close();
    // The page behind stays put while the detail is open.
    document.documentElement.classList.toggle("overflow-hidden", isOpen);
    return () => document.documentElement.classList.remove("overflow-hidden");
  }, [isOpen]);

  const count = games.length;
  const prev = index === null ? null : games[(index - 1 + count) % count];
  const next = index === null ? null : games[(index + 1) % count];

  return (
    <dialog
      ref={ref}
      aria-labelledby="game-detail-title"
      onClose={onClose}
      // A click on the dark area around the window (computers) lands on the dialog itself.
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className="m-0 h-full max-h-none w-full max-w-none overflow-hidden bg-slate-950 p-0 text-white backdrop:bg-black/75 md:m-auto md:h-auto md:max-h-[90vh] md:w-[calc(100%-4rem)] md:max-w-4xl md:rounded-3xl md:border md:border-white/10"
    >
      {isOpen && index !== null && (
        <div className="flex h-full flex-col md:h-auto md:max-h-[90vh]">
          <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] py-2 pl-5 pr-2 md:pl-10">
            <p className="truncate text-caption font-black uppercase tracking-widest text-cyan-400">{groupLabel}</p>
            <button
              type="button"
              aria-label="Close"
              onClick={() => ref.current?.close()}
              className="flex h-11 w-11 flex-shrink-0 items-center justify-center !rounded-full !border-0 bg-transparent p-0 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X aria-hidden className="h-6 w-6" />
            </button>
          </div>

          <DetailBody key={game.name} game={game} titleId="game-detail-title" />

          {count > 1 && prev && next && (
            <div className="flex items-center justify-between gap-3 border-t border-white/[0.08] px-5 py-3 md:px-10">
              <button type="button" onClick={() => onNavigate((index - 1 + count) % count)} className={NAV_BUTTON}>
                <ArrowLeft aria-hidden className="h-4 w-4 flex-shrink-0" />
                <span className="truncate">{prev.name}</span>
              </button>
              <button type="button" onClick={() => onNavigate((index + 1) % count)} className={NAV_BUTTON}>
                <span className="truncate">{next.name}</span>
                <ArrowRight aria-hidden className="h-4 w-4 flex-shrink-0" />
              </button>
            </div>
          )}
        </div>
      )}
    </dialog>
  );
};
