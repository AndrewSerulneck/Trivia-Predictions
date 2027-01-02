"use client";

import { motion } from "framer-motion";
import { TvCsClosingFrame } from "@/components/venue-screen/crowdSourced/TvCsClosingFrame";
import { move } from "@/components/venue-screen/fx/enter";
import { useTvCsPlay } from "@/components/venue-screen/crowdSourced/useTvCsPlay";
import { TvDesignFrame } from "@/components/venue-screen/TvSlideCanvas";
import type { CrowdSourcedTvGame } from "@/lib/crowdSourced/tv";
import { TEAM_IDS, type TeamId } from "@/lib/crowdSourced/types";
import { CROWD_SOURCED_TV_COLORS as C, SCREEN_EASE, withAlpha } from "@/lib/venueScreenBrand";
import { revealPlay, revealShot } from "@/lib/venueScreenCrowdSourcedFinale";

const ROWS_AT = 420;
/** More than three players a side take slimmer rows, so the last one ends above the corner QR. */
const ROOMY = { row: 100, gap: 18 };
const SLIM = { row: 70, gap: 10 };
/** The middle of each column, and of each score, in the 1920×1080 frame. */
const COLUMN_X: Record<TeamId, number> = { regulars: 510, walk_ins: 1410 };
const SCORE_AT: Record<TeamId, { x: number; y: number }> = { regulars: { x: 160, y: 135 }, walk_ins: { x: 1760, y: 135 } };

/** Both teams' Closing Time answers side by side; each team's best lifts and its doubled points count in. */
export const TvCsClosingReveal = ({ tv }: { tv: CrowdSourcedTvGame }) => {
  const { shot, pending } = useTvCsPlay(tv, revealShot, revealPlay);
  const { view } = tv;
  if (!shot || !view.closing) return null;
  const { row: height, gap } = TEAM_IDS.some((team) => shot.columns[team].length > 3) ? SLIM : ROOMY;
  return (
    <div className="relative min-h-0 flex-1" data-testid="tv-cs-closing-reveal">
      <TvDesignFrame>
        <div key={pending ? "pending" : "ready"} className="contents">
          <TvCsClosingFrame closing={view.closing} names={view.teamNames} scores={shot.scores}>
            <div className="absolute grid grid-cols-2" style={{ left: 120, right: 120, top: ROWS_AT, columnGap: 120 }}>
              {TEAM_IDS.map((team) => (
                <ul key={team} className="flex flex-col" style={{ gap }} data-team={team}>
                  {shot.columns[team].map((row, i) => {
                    const lifted = row.best && shot.lifted;
                    return (
                      <motion.li
                        key={row.seatId}
                        data-best={lifted || undefined}
                        initial={false}
                        animate={{
                          opacity: i >= shot.shown ? 0 : shot.dimmed && !row.best ? 0.55 : 1,
                          transform: move({ y: i >= shot.shown ? 24 : 0, scale: lifted ? 1.05 : 1 }),
                        }}
                        transition={{ duration: 0.42, ease: SCREEN_EASE }}
                        className="relative flex items-center gap-4 rounded-[20px] border-[3px] px-[26px]"
                        style={{
                          height,
                          background: C.panel,
                          borderColor: lifted ? C.team[team] : "transparent",
                          boxShadow: lifted ? `0 0 40px ${withAlpha(C.team[team], 0.45)}` : undefined,
                        }}
                      >
                        <span className="w-[170px] shrink-0 truncate font-extrabold" style={{ fontSize: 30, color: C.muted }}>
                          {tv.people[row.seatId]?.name || "Player"}
                        </span>
                        <span className="min-w-0 flex-1 truncate font-black" style={{ fontSize: 48, color: row.points ? "#fff" : C.faded }}>
                          {row.text ?? "—"}
                        </span>
                        <span className="shrink-0 font-black tabular-nums" style={{ fontSize: 42, color: row.points ? C.lime : C.rose }}>
                          {row.points || "Miss"}
                        </span>
                        {lifted ? (
                          <span
                            className="absolute rounded-full px-[14px] font-black"
                            style={{ right: -26, top: -22, fontSize: 30, background: C.team[team], color: C.cardInk }}
                          >
                            ×2
                          </span>
                        ) : null}
                      </motion.li>
                    );
                  })}
                </ul>
              ))}
            </div>
          </TvCsClosingFrame>
          {TEAM_IDS.map((team) => {
            const points = shot.chips?.[team];
            const from = ROWS_AT + Math.max(0, shot.columns[team].findIndex((r) => r.best)) * (height + gap) + height / 2;
            return points ? (
              <div key={team} className="absolute" style={{ left: 0, top: 0, zIndex: 9 }}>
                <motion.div
                  initial={{ transform: move({ x: COLUMN_X[team], y: from, scale: 0.8 }), opacity: 0 }}
                  animate={{ transform: move(SCORE_AT[team]), opacity: 1 }}
                  transition={{ duration: 0.9, ease: SCREEN_EASE }}
                >
                  <span className="block -translate-x-1/2 -translate-y-1/2 rounded-full px-6 py-0.5 font-black" style={{ fontSize: 56, background: C.lime, color: C.limeInk }}>
                    +{points}
                  </span>
                </motion.div>
              </div>
            ) : null;
          })}
        </div>
      </TvDesignFrame>
    </div>
  );
};
