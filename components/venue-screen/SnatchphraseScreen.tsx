"use client";

import { useEffect, useState } from "react";
import { AutoScaleToFit } from "@/components/venue-screen/AutoScaleToFit";
import { appDockClearArea } from "@/components/venue-screen/TvAppDock";
import { TvSnatchphraseBoard } from "@/components/venue-screen/TvSnatchphraseBoard";
import { OneShotShine } from "@/components/venue-screen/fx/MomentOverlays";
import { useFxAt, useFxMoment } from "@/components/venue-screen/fx/useFx";
import { useReducedMotionAfterHydration } from "@/components/venue-screen/fx/useReducedMotionAfterHydration";
import { secondsUntil } from "@/lib/snatchphraseLive";
import type { VenueScreenState } from "@/lib/venueScreen";
import { getPodiumAccent, SCREEN_COLORS, withAlpha } from "@/lib/venueScreenBrand";
import type { SnatchphrasePuzzlePublic, SnatchphraseStanding } from "@/types";

// Snatchphrase on the venue TV (docs/snatchphrase-plan.md Phase 4.2): category, board, next-letter ring, the winner or
// answer card, and the match standings. The bottom band's right side belongs to the "Get the app" QR
// (VenueScreenClient): nothing here is drawn there.

type SnatchphraseState = Extract<VenueScreenState, { mode: "snatchphrase" }>;

/** The bottom band: as tall as the corner QR, and clear of it on the right. */
const BAND = "flex h-[320px] shrink-0 items-center pb-6 pl-20 pr-[700px]";

/**
 * Seconds to the next letter on the server's clock. The first render uses the reply's own time, so the server and the
 * TV draw the same thing; the TV's clock offset is taken once it is running.
 */
const useTvSecondsUntil = (dueAtMs: number, serverNowMs: number): number => {
  const [clock, setClock] = useState<{ offsetMs: number; nowMs: number } | null>(null);
  useEffect(() => {
    const offsetMs = serverNowMs - Date.now();
    const tick = () => setClock({ offsetMs, nowMs: Date.now() });
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 250);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [serverNowMs]);
  return clock ? secondsUntil(dueAtMs, clock.offsetMs, clock.nowMs) : secondsUntil(dueAtMs, 0, serverNowMs);
};

const RADIUS = 92;
const LENGTH = 2 * Math.PI * RADIUS;

const NextLetter = ({ dueAtMs, serverNowMs, intervalMs }: { dueAtMs: number; serverNowMs: number; intervalMs: number }) => {
  const total = Math.max(1, Math.round(intervalMs / 1_000));
  const left = Math.min(total, useTvSecondsUntil(dueAtMs, serverNowMs));
  const still = useReducedMotionAfterHydration();
  return (
    <div className="flex items-center gap-10" data-testid="tv-snatchphrase-ring">
      <div className="relative flex size-52 items-center justify-center">
        <svg aria-hidden viewBox="0 0 200 200" className="absolute inset-0 size-full -rotate-90">
          <circle cx="100" cy="100" r={RADIUS} fill="none" strokeWidth="9" stroke={withAlpha(SCREEN_COLORS.violet400, 0.25)} />
          <circle
            // Refills at once for the next letter instead of sweeping back.
            key={dueAtMs}
            cx="100"
            cy="100"
            r={RADIUS}
            fill="none"
            strokeWidth="9"
            strokeLinecap="round"
            stroke={SCREEN_COLORS.amber300}
            strokeDasharray={LENGTH}
            strokeDashoffset={LENGTH * (1 - left / total)}
            style={still ? undefined : { transition: "stroke-dashoffset 1s linear" }}
          />
        </svg>
        <span className="text-7xl font-black tabular-nums text-white">{left}</span>
      </div>
      <p className="text-5xl font-black text-slate-300">Next letter</p>
    </div>
  );
};

/** Who got it, or that nobody did. The answer itself is the full board above. */
const ResultCard = ({ puzzle }: { puzzle: SnatchphrasePuzzlePublic }) => {
  const winner = puzzle.winner;
  const moment = useFxMoment(winner ? `snatchphrase:${puzzle.id}:solved` : null);
  // Confetti ends above the corner QR (D16: never covered).
  useFxAt(moment, 350, (fx) => {
    fx.shower({
      key: `snatchphrase:${puzzle.id}:shower`,
      area: appDockClearArea(),
      kind: "mixed",
      colors: [SCREEN_COLORS.amber300, SCREEN_COLORS.amber500, SCREEN_COLORS.violet400, SCREEN_COLORS.white],
      count: 48,
      duration: 3,
    });
  });

  if (!winner) {
    return (
      <p className="text-8xl font-black text-white" data-testid="tv-snatchphrase-result">
        No one got it
      </p>
    );
  }
  return (
    <div
      className="relative flex max-w-full items-center gap-10 overflow-hidden rounded-[40px] border-4 px-12 py-9"
      style={{ borderColor: withAlpha(SCREEN_COLORS.amber300, 0.6), background: withAlpha(SCREEN_COLORS.amber300, 0.14) }}
      data-testid="tv-snatchphrase-result"
    >
      {moment ? <OneShotShine delayS={0.4} /> : null}
      <p className="flex min-w-0 items-baseline gap-6 text-8xl font-black leading-tight text-white">
        <span className="truncate">{winner.name ?? "Someone"}</span>
        <span className="shrink-0">got it</span>
      </p>
      <p className="shrink-0 text-8xl font-black tabular-nums" style={{ color: SCREEN_COLORS.amber300 }}>
        +{winner.points}
      </p>
    </div>
  );
};

const Standings = ({ standings }: { standings: SnatchphraseStanding[] }) => (
  <div className="flex w-full flex-col items-center gap-10 px-20" data-testid="tv-snatchphrase-standings">
    <p className="text-7xl font-black text-white">{standings.length > 0 ? "Standings" : "No one scored"}</p>
    {/* Top five down the left, the rest down the right. */}
    <ol
      className={`grid w-full grid-flow-col grid-rows-5 gap-x-10 gap-y-5 ${
        standings.length > 5 ? "grid-cols-2" : "max-w-6xl grid-cols-1"
      }`}
    >
      {standings.map((row, index) => {
        const podium = getPodiumAccent(index + 1);
        return (
          <li
            key={`${row.name ?? "gone"}:${index}`}
            className="flex min-w-0 items-center gap-8 rounded-3xl border-4 bg-slate-900/80 px-10 py-5 text-6xl font-black text-white"
            style={{ borderColor: podium?.ring ?? "transparent" }}
          >
            <span className="w-20 shrink-0 tabular-nums" style={{ color: podium?.text ?? "#94a3b8" }}>
              {index + 1}
            </span>
            <span className="min-w-0 flex-1 truncate">{row.name ?? "—"}</span>
            <span className="shrink-0 tabular-nums" style={{ color: SCREEN_COLORS.amber300 }}>
              {row.points}
            </span>
          </li>
        );
      })}
    </ol>
  </div>
);

export const SnatchphraseScreen = ({ state }: { state: SnatchphraseState }) => {
  const room = state.snatchphrase;
  const puzzle = room.puzzle;
  if (!puzzle) return null;

  if (room.phase === "standings") {
    return (
      <section className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1">
          <AutoScaleToFit contentKey={room.standings.map((row) => row.name).join("|")} className="flex flex-col items-center justify-center py-6">
            <Standings standings={room.standings} />
          </AutoScaleToFit>
        </div>
        {/* Keeps the list above the QR. */}
        <div aria-hidden className="h-[320px] shrink-0" />
      </section>
    );
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center justify-center gap-8 pt-8">
        <p
          className="rounded-full border-4 px-12 py-3 text-6xl font-black uppercase tracking-[0.12em]"
          style={{
            color: SCREEN_COLORS.amber300,
            borderColor: withAlpha(SCREEN_COLORS.amber300, 0.4),
            background: withAlpha(SCREEN_COLORS.amber300, 0.1),
          }}
        >
          {puzzle.category}
        </p>
        <p className="text-5xl font-black tabular-nums text-slate-400">
          {puzzle.index} of {room.puzzlesPerMatch}
        </p>
      </div>
      <div className="min-h-0 flex-1">
        <AutoScaleToFit contentKey={puzzle.id} className="flex flex-col items-center justify-center px-20 py-4">
          <TvSnatchphraseBoard key={puzzle.id} puzzle={puzzle} />
        </AutoScaleToFit>
      </div>
      <div className={BAND}>
        {puzzle.status !== "open" ? (
          <ResultCard key={puzzle.id} puzzle={puzzle} />
        ) : room.phaseEndsAtMs !== null ? (
          <NextLetter dueAtMs={room.phaseEndsAtMs} serverNowMs={room.serverNowMs} intervalMs={puzzle.revealIntervalMs} />
        ) : null}
      </div>
    </section>
  );
};
