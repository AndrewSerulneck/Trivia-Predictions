"use client";

import { motion } from "framer-motion";
import { neonStyle, TvCsClosingFrame } from "@/components/venue-screen/crowdSourced/TvCsClosingFrame";
import { TvCsClock } from "@/components/venue-screen/crowdSourced/TvCsClockRing";
import { useTvCsPlay } from "@/components/venue-screen/crowdSourced/useTvCsPlay";
import { TvDesignFrame } from "@/components/venue-screen/TvSlideCanvas";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import type { CrowdSourcedTvGame } from "@/lib/crowdSourced/tv";
import { TEAM_IDS } from "@/lib/crowdSourced/types";
import { CROWD_SOURCED_TV_COLORS as C, SCREEN_EASE, withAlpha } from "@/lib/venueScreenBrand";
import { askPlay, askShot, signPlay, signShot } from "@/lib/venueScreenCrowdSourcedFinale";

/** How a neon tube catches: on, off, half, on. */
const FLICKER = [0, 1, 0.1, 1, 0.3, 0, 1, 0.6, 1];

/** "Closing Time" comes on. */
export const TvCsClosingSign = ({ tv }: { tv: CrowdSourcedTvGame }) => {
  const { shot, pending } = useTvCsPlay(tv, signShot, signPlay);
  if (!shot) return null;
  return (
    <div className="relative min-h-0 flex-1" data-testid="tv-cs-closing-sign">
      <TvDesignFrame>
        <motion.h2
          key={pending ? "pending" : "ready"}
          initial={shot.flicker ? { opacity: 0 } : false}
          animate={{ opacity: shot.flicker ? FLICKER : 1 }}
          transition={{ duration: 1.5, ease: "linear" }}
          className="absolute inset-x-0 text-center font-black"
          style={{ top: 420, ...neonStyle(200) }}
        >
          Closing Time
        </motion.h2>
      </TvDesignFrame>
    </div>
  );
};

/** Everybody answers: a lamp a player, lit as they lock in, never their words (TV plan D5). */
export const TvCsClosingAsk = ({ tv, updatedAt }: { tv: CrowdSourcedTvGame; updatedAt: number }) => {
  const { shot, pending } = useTvCsPlay(tv, askShot, askPlay);
  const { view } = tv;
  if (!shot || !view.closing) return null;
  return (
    <div className="relative min-h-0 flex-1" data-testid="tv-cs-closing">
      <TvDesignFrame>
        <div key={pending ? "pending" : "ready"} className="contents">
          <TvCsClosingFrame closing={view.closing} names={view.teamNames} scores={view.scores} hideQuestion={!shot.question}>
            <p className="absolute inset-x-0 text-center font-extrabold" style={{ top: 390, fontSize: 40, color: C.muted }}>
              Everybody answers
            </p>
            <div className="absolute grid grid-cols-2" style={{ left: 120, right: 120, top: 460, columnGap: 160 }}>
              {TEAM_IDS.map((team) => (
                <ul key={team} className="flex flex-wrap content-start justify-center gap-5" data-team={team}>
                  {shot.lamps[team].map((lamp) => (
                    <li
                      key={lamp.seatId}
                      data-lit={lamp.on || undefined}
                      className="flex flex-col items-center gap-3 font-extrabold"
                      style={{ width: 170, fontSize: 32, opacity: lamp.here ? 1 : 0.5 }}
                    >
                      <span
                        aria-hidden="true"
                        className="relative rounded-full border-4"
                        style={{ width: 110, height: 110, backgroundColor: C.bulbOff, borderColor: C.rule }}
                      >
                        {/* The lit bulb, drawn once over the dark one: it only fades in. */}
                        <span
                          className="absolute -inset-1 rounded-full [transition:opacity_.25s] motion-reduce:[transition:none]"
                          style={{
                            backgroundColor: C.team[team],
                            boxShadow: `0 0 50px ${withAlpha(C.team[team], 0.9)}`,
                            opacity: lamp.on ? 1 : 0,
                          }}
                        />
                      </span>
                      <span className="w-full truncate text-center">{tv.people[lamp.seatId]?.name || "Player"}</span>
                    </li>
                  ))}
                </ul>
              ))}
            </div>
            <div className="absolute flex justify-center" style={{ left: 0, right: 0, top: 830 }}>
              {shot.checking ? (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.3, ease: SCREEN_EASE }}
                  className="font-black"
                  style={{ fontSize: 56, color: C.lime }}
                >
                  Checking…
                </motion.p>
              ) : (
                <TvCsClock from={{ view, updatedAt, serverNowMs: tv.serverNowMs }} total={RULES.ms.closing / 1000} />
              )}
            </div>
          </TvCsClosingFrame>
        </div>
      </TvDesignFrame>
    </div>
  );
};
