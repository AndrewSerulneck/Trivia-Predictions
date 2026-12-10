"use client";

import { useLayoutEffect, useRef } from "react";
import { TeamMark } from "@/components/crowd-sourced/TeamMark";
import { rateFor, TAKEOVER } from "@/components/crowd-sourced/fx/plays";
import { reducedMotion } from "@/components/crowd-sourced/fx/stage";
import { CROWD_SOURCED_TEAMS } from "@/lib/crowdSourced/rules";
import { TEAM_IDS, type TeamId } from "@/lib/crowdSourced/types";
import { nameOf, type GameNow } from "@/lib/crowdSourced/words";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

const OFF: Record<TeamId, string> = { regulars: "translateX(-101%)", walk_ins: "translateX(101%)" };

/** The game begins: the two sides come in, meet, and part on the first question. Over everything; a tap ends it. */
export const Takeover = ({ game, offsetMs, onDone }: { game: GameNow; offsetMs: number; onDone: () => void }) => {
  const sides = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  useLayoutEffect(() => {
    done.current = onDone;
  });
  const { deadlineAt } = game.view;
  useLayoutEffect(() => {
    const rate = rateFor(TAKEOVER.whole, deadlineAt === null ? Infinity : deadlineAt - (Date.now() + offsetMs));
    const over = (rate ?? 0) * TAKEOVER.gone;
    const reduced = reducedMotion();
    const meet = TAKEOVER.meet / TAKEOVER.gone;
    const part = TAKEOVER.part / TAKEOVER.gone;
    const animations = rate === null ? [] : [...(sides.current?.children ?? [])].flatMap((el, i) => {
      if (typeof el.animate !== "function") return [];
      const away = reduced ? { opacity: 0 } : { transform: OFF[TEAM_IDS[i]] };
      const here = reduced ? { opacity: 1 } : { transform: "none" };
      return [el.animate(
        [{ ...away, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" }, { ...here, offset: meet }, { ...here, offset: part, easing: "ease-in" }, away],
        { duration: over, fill: "both" },
      )];
    });
    const timer = setTimeout(() => done.current(), over);
    return () => {
      clearTimeout(timer);
      for (const animation of animations) animation.cancel();
    };
    // It plays once, from the moment it appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div
      ref={sides}
      aria-hidden="true"
      data-takeover
      className="fixed inset-x-0 top-[var(--cs-top,0px)] z-10 grid h-[var(--cs-height,100dvh)] grid-cols-2 overflow-hidden"
    >
      {TEAM_IDS.map((team) => (
        <div key={team} className={`flex min-w-0 flex-col items-center justify-center gap-1 px-2 text-center ${THEME.takeover[team]}`}>
          <TeamMark team={team} className="mb-2 h-12 w-12" />
          <p className="text-[26px] font-black leading-[30px] min-[380px]:text-[32px] min-[380px]:leading-[36px]">{CROWD_SOURCED_TEAMS[team].name}</p>
          {/* Room for a full team, so both sides line up. */}
          <div className="min-h-[130px] w-full text-[17px] font-extrabold leading-[26px]">
            {game.view.seats.filter((seat) => seat.team === team).map((seat) => (
              <p key={seat.id} className="truncate">
                {nameOf(game, seat.id)}
              </p>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};
