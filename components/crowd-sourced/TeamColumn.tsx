"use client";

import { useEffect, useRef } from "react";
import { motion, useAnimate, useReducedMotion } from "framer-motion";
import { Pencil } from "lucide-react";
import { TeamMark } from "@/components/crowd-sourced/TeamMark";
import type { LobbySeat, LobbySide } from "@/lib/crowdSourced/lobby";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import type { TeamId } from "@/lib/crowdSourced/types";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

const seatWords = (seat: LobbySeat): string => `${seat.mine ? "You" : seat.name ?? "Player"}${seat.away ? ", away" : ""}`;

const label = (side: LobbySide): string => {
  const taken = side.seats.filter((s) => s.taken);
  const who = taken.every((s) => s.name) && taken.length ? taken.map(seatWords).join(", ") : `${taken.length} of ${RULES.teamMax}`;
  return `${side.name}: ${who}. ${side.cta}`;
};

const Seat = ({ seat, team, still }: { seat: LobbySeat; team: TeamId; still: boolean }) => {
  const figure = seat.mine ? THEME.myFigure : seat.taken ? THEME.teams[team].figure : THEME.openFigure;
  return (
    <motion.span
      // A player's card flies to its new side. With Reduce Motion it fades in where it is.
      layoutId={seat.taken && !still ? `crowd-sourced-seat:${seat.key}` : undefined}
      initial={seat.taken ? { opacity: 0 } : false}
      animate={{ opacity: seat.away ? 0.45 : 1 }}
      className={`flex min-h-[34px] w-full items-center gap-2 rounded-xl px-2 min-[380px]:min-h-[48px] ${seat.mine ? THEME.mySeat : ""}`}
    >
      <svg aria-hidden="true" viewBox="0 0 20 28" className={`h-7 w-5 shrink-0 ${figure}`}>
        <circle cx="10" cy="7" r="6" />
        <path d="M1 28v-6c0-5 4-8 9-8s9 3 9 8v6z" />
      </svg>
      <span className={`min-w-0 truncate text-[14px] font-extrabold min-[380px]:text-[18px] ${seat.taken ? "" : "text-slate-400"}`}>
        {/* A taken seat whose name this phone hasn't been told is just the figure. */}
        {seat.mine ? "You" : seat.taken ? seat.name : "Open"}
      </span>
    </motion.span>
  );
};

export const TeamColumn = ({ side, busy, onTap, onRename }: { side: LobbySide; busy: boolean; onTap: () => void; onRename?: () => void }) => {
  const still = Boolean(useReducedMotion());
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const full = side.count >= RULES.teamMax;
  const wasFull = useRef(full);
  // Once, at the moment it fills. A side that was already full when the screen opened stays still.
  useEffect(() => {
    if (full && !wasFull.current && !still) void animate(scope.current, { scale: [1, 1.05, 1] }, { duration: 0.45 });
    wasFull.current = full;
  }, [animate, full, scope, still]);

  const colors = THEME.teams[side.team];
  const mine = side.cta === "Your team";
  const name = (
    <>
      <TeamMark team={side.team} />
      <span className="min-w-0 truncate">{side.name}</span>
    </>
  );
  const nameClass = `flex max-w-full items-center gap-1.5 text-[15px] font-black min-[380px]:text-[18px] ${colors.text}`;
  const rest = (
    <>
      <span className="flex min-h-0 w-full flex-1 flex-col justify-evenly gap-0.5">
        {side.seats.map((seat) => (
          <Seat key={seat.key} seat={seat} team={side.team} still={still} />
        ))}
      </span>
      <span className={`text-[15px] font-black ${mine ? THEME.accent : colors.text}`}>{side.cta}</span>
    </>
  );
  const column = `flex w-full min-w-0 flex-col items-center gap-2 px-1.5 py-3 min-[380px]:px-2.5 ${THEME.column} ${mine ? colors.mine : THEME.columnIdle}`;
  return (
    <div ref={scope} data-team={side.team} data-full={full || undefined} className="flex min-h-0 min-w-0">
      {onRename ? (
        // Your own side isn't a button to tap, so its name can be one.
        <div role="group" aria-label={label(side)} className={column}>
          <button
            type="button"
            disabled={busy}
            onClick={onRename}
            aria-label={`Rename ${side.name}`}
            className={`tp-player-hit-target tp-player-pressable -my-[11px] min-h-[44px] !border-0 !bg-transparent !p-0 !font-black ${nameClass}`}
          >
            {name}
            <Pencil aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          </button>
          {rest}
        </div>
      ) : (
        <button type="button" disabled={!side.canTap || busy} onClick={onTap} aria-label={label(side)} className={`tp-player-pressable ${column}`}>
          <span className={nameClass}>{name}</span>
          {rest}
        </button>
      )}
    </div>
  );
};
