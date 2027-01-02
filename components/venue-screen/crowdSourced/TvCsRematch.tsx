"use client";

import { motion } from "framer-motion";
import { TeamMark } from "@/components/crowd-sourced/TeamMark";
import { TvCsJoinQr } from "@/components/venue-screen/crowdSourced/TvCsJoinQr";
import { move } from "@/components/venue-screen/fx/enter";
import { useTvCsPlay } from "@/components/venue-screen/crowdSourced/useTvCsPlay";
import { TvDesignFrame } from "@/components/venue-screen/TvSlideCanvas";
import { crowdSourcedStartUrl } from "@/lib/crowdSourced/lobby";
import type { CrowdSourcedTvGame } from "@/lib/crowdSourced/tv";
import { TEAM_IDS } from "@/lib/crowdSourced/types";
import { CROWD_SOURCED_TV_COLORS as C, SCREEN_EASE } from "@/lib/venueScreenBrand";
import { rematchPlay, rematchShot } from "@/lib/venueScreenCrowdSourcedFinale";
import { teamNameOf } from "@/lib/crowdSourced/words";

/**
 * "Run it back?" (TV plan D1, D14). No lobby exists until somebody taps Rematch, so the QR opens the game's start
 * screen at this bar (`venueId`, CR1.1); once one does, the TV moves to it, with its join QR.
 */
export const TvCsRematch = ({ tv, venueId }: { tv: CrowdSourcedTvGame; venueId: string }) => {
  const { shot, pending } = useTvCsPlay(tv, rematchShot, rematchPlay, "rematch");
  if (!shot) return null;
  return (
    <div className="relative min-h-0 flex-1" data-testid="tv-cs-rematch">
      <TvDesignFrame>
        <div key={pending ? "pending" : "ready"} className="contents">
          <motion.h2
            initial={false}
            animate={{ opacity: shot.in ? 1 : 0, transform: shot.in ? move() : move({ y: 40, scale: 1.2 }) }}
            transition={{ duration: 0.6, ease: SCREEN_EASE }}
            className="absolute origin-left font-black"
            style={{ left: 120, top: 300, fontSize: 180, lineHeight: 1, letterSpacing: "-0.02em" }}
          >
            Run it back?
          </motion.h2>
          <motion.div
            initial={false}
            animate={{ opacity: shot.in ? 1 : 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="absolute flex gap-10 font-black"
            style={{ left: 124, top: 520, fontSize: 48 }}
          >
            {TEAM_IDS.map((team) => (
              <p key={team} className="flex items-center gap-3" style={{ color: C.team[team] }}>
                <TeamMark team={team} className="h-9 w-9 shrink-0" />
                <span className="max-w-[480px] truncate">{teamNameOf(tv.view, team)}</span>
                <span className="tabular-nums text-white">{shot.scores[team]}</span>
              </p>
            ))}
          </motion.div>
          <TvCsJoinQr value={crowdSourcedStartUrl(venueId)} label="Scan to play" title="Play Crowd Sourced" />
        </div>
      </TvDesignFrame>
    </div>
  );
};
