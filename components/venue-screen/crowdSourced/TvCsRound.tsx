"use client";

import { motion } from "framer-motion";
import { TvCsBottom } from "@/components/venue-screen/crowdSourced/TvCsBottom";
import { CLOCK_SIZE, TvCsClock, useTvCsSeconds, type TvCsClockFrom } from "@/components/venue-screen/crowdSourced/TvCsClockRing";
import { TvCsDugout } from "@/components/venue-screen/crowdSourced/TvCsDugout";
import { TvCsFlights } from "@/components/venue-screen/crowdSourced/TvCsFlights";
import { TvCsStage } from "@/components/venue-screen/crowdSourced/TvCsStage";
import { useTvCsPlay } from "@/components/venue-screen/crowdSourced/useTvCsPlay";
import { enterFrom } from "@/components/venue-screen/fx/enter";
import { EdgeGlow } from "@/components/venue-screen/fx/MomentOverlays";
import { useFxTier } from "@/components/venue-screen/fx/useFx";
import { TvDesignFrame } from "@/components/venue-screen/TvSlideCanvas";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import type { CrowdSourcedTvGame } from "@/lib/crowdSourced/tv";
import { TEAM_IDS, type TeamId } from "@/lib/crowdSourced/types";
import type { PublicView } from "@/lib/crowdSourced/view";
import { clockSeconds, showsClock } from "@/lib/crowdSourced/words";
import { CROWD_SOURCED_TV_COLORS as C, SCREEN_EASE } from "@/lib/venueScreenBrand";
import { tvPlay, tvShot, type TvShot } from "@/lib/venueScreenCrowdSourcedRound";

/** A question this long takes the smaller type, so two lines stay clear of the dugouts. */
const LONG_QUESTION = 58;

/** The big clock: centred between the dugouts, low on the stage, clear of the Steal banner and over the Tip-Off panel. */
const CLOCK_TOP = 810;

const Header = ({ view, shot }: { view: PublicView; shot: TvShot }) => {
  const board = view.board;
  if (!board) return null;
  const slam = shot.question === "slam";
  return (
    <div className="absolute" style={{ left: 70, right: 70, top: 40 }}>
      <p className="font-extrabold" style={{ fontSize: 34, color: C.lime }}>
        {`Round ${board.number} of ${board.of}${board.multiplier > 1 ? ` · ×${board.multiplier}` : ""}`}
      </p>
      {/* One block, not word by word: a TV stick draws it once and slides it in. */}
      <motion.h2
        key={`${slam}`}
        {...enterFrom({ y: -30, scale: 1.12 }, !slam)}
        transition={{ duration: 0.5, ease: SCREEN_EASE }}
        className="line-clamp-2 origin-left text-pretty font-black text-white"
        style={{ fontSize: board.question.length > LONG_QUESTION ? 52 : 64, lineHeight: 1.08, marginTop: 6, visibility: shot.question === "hidden" ? "hidden" : "visible" }}
      >
        {board.question}
      </motion.h2>
    </div>
  );
};

/** The last five seconds: the edge of the screen lights up and holds. */
const LowEdge = ({ from }: { from: TvCsClockFrom }) => {
  const left = useTvCsSeconds(from);
  if (left <= 0 || left > 5) return null;
  return (
    <div aria-hidden="true" data-testid="tv-cs-edge" className="pointer-events-none absolute inset-0" style={{ zIndex: 20, border: `10px solid ${C.amber}` }}>
      <EdgeGlow color={C.amber} />
    </div>
  );
};

/** A round on the bar's TV (docs/crowd-sourced-tv-display-plan.md Phase 4): intro, Tip-Off, turns, Swing and reveal. */
export const TvCsRound = ({ tv, updatedAt }: { tv: CrowdSourcedTvGame; updatedAt: number }) => {
  const tier = useFxTier();
  const { shot, pending } = useTvCsPlay(tv, tvShot, tvPlay);
  const view = tv.view;
  if (!shot) return null;
  const animate = tier !== "off";
  const answering = showsClock(view);
  const from: TvCsClockFrom = { view, updatedAt, serverNowMs: tv.serverNowMs };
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
          <TvCsClock from={from} total={clockSeconds(view)} on={answering} />
        </div>
        <TvCsBottom pot={shot.pot} misses={shot.misses} animate={animate} />
        <TvCsFlights shot={shot} nameOf={(id) => tv.people[id]?.name || "Player"} players={players} />
        {answering ? <LowEdge from={from} /> : null}
      </TvDesignFrame>
    </div>
  );
};
