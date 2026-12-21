"use client";

import { motion } from "framer-motion";
import { TvCsBottom } from "@/components/venue-screen/crowdSourced/TvCsBottom";
import { CLOCK_SIZE, TvCsClockRing } from "@/components/venue-screen/crowdSourced/TvCsClockRing";
import { TvCsDugout } from "@/components/venue-screen/crowdSourced/TvCsDugout";
import { TvCsFlights } from "@/components/venue-screen/crowdSourced/TvCsFlights";
import { TvCsStage } from "@/components/venue-screen/crowdSourced/TvCsStage";
import { useTvCsPlay } from "@/components/venue-screen/crowdSourced/useTvCsPlay";
import { useFxTier } from "@/components/venue-screen/fx/useFx";
import { TvDesignFrame } from "@/components/venue-screen/TvSlideCanvas";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import type { CrowdSourcedTvGame } from "@/lib/crowdSourced/tv";
import { TEAM_IDS, type TeamId } from "@/lib/crowdSourced/types";
import type { PublicView } from "@/lib/crowdSourced/view";
import { clockSeconds, showsClock } from "@/lib/crowdSourced/words";
import { CROWD_SOURCED_TV_COLORS as C, SCREEN_EASE, withAlpha } from "@/lib/venueScreenBrand";
import { tvPlay, tvSecondsLeft, tvShot, type TvShot } from "@/lib/venueScreenCrowdSourcedRound";

/** A question this long takes the smaller type, so two lines stay clear of the dugouts. */
const LONG_QUESTION = 58;

/** The big clock: centred between the dugouts, low on the stage, clear of the Steal banner and over the Tip-Off panel. */
const CLOCK_TOP = 810;

const Header = ({ view, shot }: { view: PublicView; shot: TvShot }) => {
  const board = view.board;
  if (!board) return null;
  const words = board.question.split(" ");
  const slam = shot.question === "slam";
  return (
    <div className="absolute" style={{ left: 70, right: 70, top: 40 }}>
      <p className="font-extrabold" style={{ fontSize: 34, color: C.lime }}>
        {`Round ${board.number} of ${board.of}${board.multiplier > 1 ? ` · ×${board.multiplier}` : ""}`}
      </p>
      <h2
        className="line-clamp-2 text-pretty font-black text-white"
        style={{ fontSize: board.question.length > LONG_QUESTION ? 52 : 64, lineHeight: 1.08, marginTop: 6, visibility: shot.question === "hidden" ? "hidden" : "visible" }}
      >
        {words.map((word, i) => (
          <motion.span
            key={`${slam}:${i}`}
            initial={slam ? { y: -30, scale: 1.5, opacity: 0 } : false}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            transition={{ duration: 0.38, delay: i * 0.09, ease: SCREEN_EASE }}
            className="mr-[0.24em] inline-block"
          >
            {word}
          </motion.span>
        ))}
      </h2>
      <p className="font-bold" style={{ fontSize: 32, color: C.muted, marginTop: 8, visibility: shot.asked ? "visible" : "hidden" }}>
        {`We asked ${board.people} ${board.people === 1 ? "person" : "people"}`}
      </p>
    </div>
  );
};

/** A round on the bar's TV (docs/crowd-sourced-tv-display-plan.md Phase 4): intro, Tip-Off, turns, Swing and reveal. */
export const TvCsRound = ({ tv, updatedAt, nowMs }: { tv: CrowdSourcedTvGame; updatedAt: number; nowMs: number }) => {
  const tier = useFxTier();
  const { shot, pending } = useTvCsPlay(tv, tvShot, tvPlay);
  const view = tv.view;
  if (!shot) return null;
  const animate = tier !== "off";
  const left = showsClock(view) ? tvSecondsLeft(view, updatedAt, nowMs, tv.serverNowMs) : null;
  const players = Object.fromEntries(
    TEAM_IDS.map((team) => [team, view.seats.filter((s) => s.team === team && !s.left).length]),
  ) as Record<TeamId, number>;
  return (
    <div className="relative min-h-0 flex-1" data-testid="tv-cs-round">
      <TvDesignFrame>
        <Header view={view} shot={shot} />
        {TEAM_IDS.map((team) => (
          <TvCsDugout
            key={team}
            team={team}
            view={view}
            people={tv.people}
            score={shot.scores[team]}
            rows={shot.rows.filter((r) => r.team === team)}
            lit={shot.up.includes(team)}
            dim={shot.dim === team}
            activeSeatId={shot.activeSeatId}
            flash={shot.pour?.team === team ? shot.pour.id : null}
            animate={animate}
          />
        ))}
        <TvCsStage shot={shot} people={tv.people} tier={tier} pending={pending} />
        <div className="absolute" style={{ left: 960 - CLOCK_SIZE / 2, top: CLOCK_TOP, zIndex: 7 }}>
          <TvCsClockRing clock={left === null ? null : { left, total: clockSeconds(view) }} />
        </div>
        <TvCsBottom pot={shot.pot} misses={shot.misses} animate={animate} />
        <TvCsFlights shot={shot} nameOf={(id) => tv.people[id]?.name || "Player"} players={players} />
        {left !== null && left <= 5 && left > 0 ? (
          <div
            aria-hidden="true"
            data-testid="tv-cs-edge"
            className="pointer-events-none absolute inset-0 motion-safe:animate-pulse"
            style={{ zIndex: 20, boxShadow: `inset 0 0 0 10px ${C.amber}, inset 0 0 140px ${withAlpha(C.amber, 0.45)}` }}
          />
        ) : null}
      </TvDesignFrame>
    </div>
  );
};
