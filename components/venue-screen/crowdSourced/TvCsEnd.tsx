"use client";

import { useEffect } from "react";
import { motion } from "framer-motion";
import { useTvCsPlay } from "@/components/venue-screen/crowdSourced/useTvCsPlay";
import { move } from "@/components/venue-screen/fx/enter";
import { useFx } from "@/components/venue-screen/fx/useFx";
import { appDockClearArea } from "@/components/venue-screen/TvAppDock";
import { TvDesignFrame } from "@/components/venue-screen/TvSlideCanvas";
import type { CrowdSourcedTvGame } from "@/lib/crowdSourced/tv";
import type { TeamId } from "@/lib/crowdSourced/types";
import { CROWD_SOURCED_TV_COLORS as C, SCREEN_EASE, withAlpha } from "@/lib/venueScreenBrand";
import { endPlay, endShot, type TvEndShot } from "@/lib/venueScreenCrowdSourcedFinale";

/** "Winner: " and a 16-character name stay on one line. */
const titleSize = (title: string): number => (title.length > 16 ? 120 : 170);

/** Paper in the winning side's colours. */
const CONFETTI: Record<TeamId | "tie", readonly string[]> = {
  regulars: [C.team.regulars, C.cream, C.lime],
  walk_ins: [C.team.walk_ins, C.cream, C.lime],
  tie: [C.team.regulars, C.team.walk_ins, C.lime],
};

const Card = ({ title, value, detail, shown }: { title: string; value: string; detail: string; shown: boolean }) => (
  <motion.div
    initial={false}
    animate={{ opacity: shown ? 1 : 0, transform: move({ y: shown ? 0 : 80 }) }}
    transition={{ duration: 0.6, ease: SCREEN_EASE }}
    className="rounded-[30px] px-[34px] py-6"
    style={{ width: 560, background: C.night, color: C.ink }}
  >
    <p className="font-extrabold" style={{ fontSize: 32, color: C.lime }}>{title}</p>
    <p className="truncate font-black" style={{ fontSize: 68, lineHeight: 1.1 }}>{value}</p>
    <p className="truncate font-extrabold" style={{ fontSize: 34, color: C.muted }}>{detail}</p>
  </motion.div>
);

/** The other side walked: said short, with no party. */
const Forfeit = ({ shot }: { shot: TvEndShot & { winner: TeamId; gone: string } }) => (
  <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 text-center">
    <p className="font-black" style={{ fontSize: 90, color: C.faded }}>{shot.gone}</p>
    <motion.h2
      initial={false}
      animate={{ opacity: shot.headline ? 1 : 0, transform: move({ scale: shot.headline ? 1 : 1.8 }) }}
      transition={{ duration: 0.6, ease: SCREEN_EASE }}
      className="font-black"
      style={{ fontSize: titleSize(shot.title), lineHeight: 1, color: C.team[shot.winner] }}
    >
      {shot.title}
    </motion.h2>
    <p className="font-black tabular-nums" style={{ fontSize: 56 }}>{shot.score}</p>
  </div>
);

/** The winner: their colour floods the screen, then who played, the MVP (D7) and the game's best answer. */
export const TvCsEnd = ({ tv }: { tv: CrowdSourcedTvGame }) => {
  const { shot, pending } = useTvCsPlay(tv, endShot, endPlay);
  const fx = useFx();
  const side = shot?.winner ?? "tie";
  const shower = !pending && Boolean(shot?.confetti);

  useEffect(() => {
    if (shower) fx.shower({ key: `cs:${tv.gameId}:final`, area: appDockClearArea(), kind: "confetti", colors: CONFETTI[side] });
  }, [fx, tv.gameId, shower, side]);

  if (!shot) return null;
  const nameOf = (id: string): string => tv.people[id]?.name || "Player";
  const background = shot.winner
    ? C.team[shot.winner]
    : `linear-gradient(90deg, ${C.team.regulars} 50%, ${C.team.walk_ins} 50%)`;
  const best = shot.best;
  return (
    <div className="relative min-h-0 flex-1" data-testid="tv-cs-end">
      <TvDesignFrame>
        <div key={pending ? "pending" : "ready"} className="contents">
          {shot.winner && shot.gone ? (
            <Forfeit shot={{ ...shot, winner: shot.winner, gone: shot.gone }} />
          ) : (
            // From the top, so the cards end above the corner QR.
            <div className="absolute inset-0 flex flex-col items-center pt-14 text-center" style={{ color: C.night }}>
              {/* The flood is a layer of its own that stretches across. The words over it come in only once it has. */}
              <motion.div
                aria-hidden="true"
                data-testid="tv-cs-flood"
                initial={false}
                animate={{ transform: shot.flood ? "scaleX(1)" : "scaleX(0)" }}
                transition={{ duration: 0.65, ease: [0.7, 0, 0.3, 1] }}
                className="absolute inset-0 origin-left"
                style={{ background }}
              />
              <motion.h2
                initial={false}
                animate={{ opacity: shot.headline ? 1 : 0, transform: move({ scale: shot.headline ? 1 : 2.2 }) }}
                transition={{ duration: 0.55, ease: SCREEN_EASE }}
                className="relative font-black"
                style={{ fontSize: titleSize(shot.title), lineHeight: 1, letterSpacing: "-0.02em" }}
              >
                {shot.title}
              </motion.h2>
              <motion.p
                initial={false}
                animate={{ opacity: shot.headline ? 1 : 0 }}
                transition={{ duration: 0.4, delay: 0.3 }}
                className="relative mt-6 font-black tabular-nums"
                style={{ fontSize: 60 }}
              >
                {shot.score}
              </motion.p>
              <ul className="relative mt-10 flex flex-wrap justify-center gap-[18px]" style={{ maxWidth: 1700 }}>
                {shot.roll.map((id, i) => (
                  <motion.li
                    key={id}
                    initial={false}
                    animate={{ opacity: i < shot.rolled ? 1 : 0, transform: i < shot.rolled ? move() : move({ y: 30, scale: 0.7 }) }}
                    transition={{ duration: 0.42, ease: SCREEN_EASE }}
                    className="max-w-[420px] truncate rounded-full px-7 py-1.5 font-black"
                    style={{ fontSize: 40, background: withAlpha(C.night, 0.14) }}
                  >
                    {nameOf(id)}
                  </motion.li>
                ))}
              </ul>
              <div className="relative mt-12 flex gap-10 text-left">
                {shot.mvp ? (
                  <Card title="MVP" value={shot.mvp.seatIds.map(nameOf).join(", ")} detail={`${shot.mvp.points} crowd points`} shown={shot.cards > 0} />
                ) : null}
                {best ? (
                  <Card title="Best answer" value={best.label} detail={`${best.points} · ${nameOf(best.seatId)}`} shown={shot.cards > 1} />
                ) : null}
              </div>
            </div>
          )}
        </div>
      </TvDesignFrame>
    </div>
  );
};
