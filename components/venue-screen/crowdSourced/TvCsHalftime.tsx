"use client";

import { motion } from "framer-motion";
import { move } from "@/components/venue-screen/fx/enter";
import { TvCsSide } from "@/components/venue-screen/crowdSourced/TvCsSide";
import { useTvCsPlay } from "@/components/venue-screen/crowdSourced/useTvCsPlay";
import { TvDesignFrame } from "@/components/venue-screen/TvSlideCanvas";
import type { CrowdSourcedTvGame } from "@/lib/crowdSourced/tv";
import { TEAM_IDS } from "@/lib/crowdSourced/types";
import { CROWD_SOURCED_TV_COLORS as C, SCREEN_EASE } from "@/lib/venueScreenBrand";
import { halftimePlay, halftimeShot, tvRoster } from "@/lib/venueScreenCrowdSourcedFinale";
import { teamNameOf } from "@/lib/crowdSourced/words";

const BAR = 1500;

/** Halftime on the bar's TV: a tug bar pulled toward the leader, both rosters, what's left. */
export const TvCsHalftime = ({ tv }: { tv: CrowdSourcedTvGame }) => {
  const { shot, pending } = useTvCsPlay(tv, halftimeShot, halftimePlay);
  if (!shot) return null;
  return (
    <div className="relative min-h-0 flex-1" data-testid="tv-cs-halftime">
      <TvDesignFrame>
        <div key={pending ? "pending" : "ready"} className="contents">
          <h2 className="absolute inset-x-0 text-center font-black" style={{ top: 90, fontSize: 150, lineHeight: 1, color: C.lime }}>
            Halftime
          </h2>
          <div className="absolute flex justify-between" style={{ left: 210, width: BAR, top: 320 }}>
            {TEAM_IDS.map((team) => (
              <TvCsSide key={team} team={team} label={teamNameOf(tv.view, team)} score={shot.scores[team]} name={52} size={120} />
            ))}
          </div>
          <div className="absolute rounded-full" style={{ left: 210, width: BAR, top: 560, height: 96, background: C.team.walk_ins }}>
            {/* The bar clips the fill: a scaled fill with corners of its own would squash them. */}
            <div className="absolute inset-0 overflow-hidden rounded-full">
              <div
                className="absolute inset-0 origin-left [transition:transform_.4s_ease-in-out] motion-reduce:[transition:none]"
                style={{ background: C.team.regulars, transform: `scaleX(${shot.knot})` }}
              />
            </div>
            <div
              data-testid="tv-cs-knot"
              className="absolute left-0 top-1/2 [transition:transform_.4s_ease-in-out] motion-reduce:[transition:none]"
              style={{ transform: `translateX(${Math.round(shot.knot * BAR)}px)` }}
            >
              <div
                className="-translate-x-1/2 -translate-y-1/2 rounded-full border-[10px]"
                style={{ width: 132, height: 132, background: C.cream, borderColor: C.card }}
              />
            </div>
          </div>
          <motion.div
            initial={false}
            animate={{ opacity: shot.rosters ? 1 : 0, transform: move({ y: shot.rosters ? 0 : 20 }) }}
            transition={{ duration: 0.5, ease: SCREEN_EASE }}
            className="absolute flex justify-between gap-10 font-extrabold"
            style={{ left: 210, width: BAR, top: 710, fontSize: 36, color: C.ink }}
          >
            {TEAM_IDS.map((team) => (
              <p key={team} className={`flex min-w-0 flex-1 flex-wrap gap-x-7 ${team === "walk_ins" ? "justify-end" : ""}`}>
                {tvRoster(tv.view, team).map((id) => (
                  <span key={id} className="max-w-[340px] truncate">{tv.people[id]?.name || "Player"}</span>
                ))}
              </p>
            ))}
          </motion.div>
          <motion.p
            initial={false}
            animate={{ opacity: shot.left === null ? 0 : 1 }}
            transition={{ duration: 0.5 }}
            className="absolute inset-x-0 text-center font-black"
            style={{ top: 870, fontSize: 52 }}
          >
            {shot.left}
          </motion.p>
        </div>
      </TvDesignFrame>
    </div>
  );
};
