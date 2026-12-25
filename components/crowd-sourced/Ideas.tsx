"use client";

import type { Idea } from "@/lib/crowdSourced/seat";
import { nameOf, type GameNow } from "@/lib/crowdSourced/words";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

const CHIP = `flex min-h-[44px] max-w-full items-center gap-1.5 px-3 text-[15px] ${THEME.idea}`;

/** The team's ideas, newest first. For the player who is up, tapping one fills the box. One row that scrolls sideways.
 * With the keyboard up it is the first thing to give way. */
export const Ideas = ({ game, compact, onPick }: { game: GameNow; compact: boolean; onPick?: (idea: Idea) => void }) => {
  const ideas = [...(game.me?.suggestions ?? [])].reverse();
  if (ideas.length === 0) return null;
  return (
    <ul aria-label="Ideas" className={`flex gap-2 overflow-x-auto overscroll-x-contain ${compact ? "min-h-0 shrink overflow-y-hidden" : "shrink-0"}`}>
      {ideas.map((idea) => {
        const inside = (
          <>
            <span className="max-w-[240px] break-words text-left font-extrabold leading-[18px]">{idea.text}</span>
            <span data-name className="max-w-[90px] truncate text-footnote font-bold text-slate-400">{nameOf(game, idea.seatId)}</span>
          </>
        );
        return (
          <li key={idea.id} className="shrink-0">
            {onPick ? (
              <button
                type="button"
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => onPick(idea)}
                className={`tp-player-hit-target tp-player-pressable ${CHIP}`}
              >
                {inside}
              </button>
            ) : (
              <span className={`rounded-xl border border-slate-700 ${CHIP}`}>{inside}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
};
