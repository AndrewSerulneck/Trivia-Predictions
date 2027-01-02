"use client";

import { AnimatePresence, motion } from "framer-motion";
import { TeamMark } from "@/components/crowd-sourced/TeamMark";
import { DUGOUT, RAIL_SHOWS } from "@/components/venue-screen/crowdSourced/geometry";
import { TvCsOdometer } from "@/components/venue-screen/crowdSourced/TvCsOdometer";
import { enterFrom } from "@/components/venue-screen/fx/enter";
import { StillGlow } from "@/components/venue-screen/fx/StillGlow";
import type { People } from "@/lib/crowdSourced/live";
import type { TeamId } from "@/lib/crowdSourced/types";
import type { PublicView } from "@/lib/crowdSourced/view";
import { CROWD_SOURCED_TV_COLORS as C, SCREEN_EASE, withAlpha } from "@/lib/venueScreenBrand";
import type { TvRow } from "@/lib/venueScreenCrowdSourcedRound";
import { teamNameOf } from "@/lib/crowdSourced/words";

const PLAYER_ROW = 46;

const Rail = ({ rows, color, animate }: { rows: TvRow[]; color: string; animate: boolean }) => (
  <ul className="mt-4 flex min-h-0 flex-1 flex-col gap-[6px] overflow-hidden pt-[14px]" style={{ borderTop: `2px solid ${C.rule}` }}>
    <AnimatePresence initial={false}>
      {rows.slice(-RAIL_SHOWS).map((row) => {
        const hit = row.outcome === "hit";
        const struck = row.outcome === "miss" && row.text !== null;
        return (
          <motion.li
            key={row.key}
            {...enterFrom({ x: -40 }, !animate)}
            transition={{ duration: 0.4, ease: SCREEN_EASE }}
            className="relative flex shrink-0 items-center justify-between gap-3 rounded-xl px-[14px] font-extrabold"
            style={{ height: PLAYER_ROW, fontSize: 30, background: hit ? withAlpha(color, 0.24) : undefined, color: hit ? "#fff" : C.faded }}
          >
            <span className={`truncate ${row.outcome === "timeout" ? "italic" : ""}`}>
              {row.outcome === "timeout" ? "Out of time" : row.text ?? "—"}
            </span>
            {hit ? (
              <b className="font-black" style={{ color: C.lime }}>
                {row.points}
              </b>
            ) : null}
            {struck ? (
              <motion.i
                aria-hidden="true"
                data-struck="true"
                initial={animate ? { transform: "scaleX(0)" } : false}
                animate={{ transform: "scaleX(1)" }}
                transition={{ duration: 0.38, delay: 0.3 }}
                className="absolute inset-x-[10px] origin-left rounded-sm"
                style={{ top: PLAYER_ROW / 2 - 2, height: 4, background: C.rose }}
              />
            ) : null}
          </motion.li>
        );
      })}
    </AnimatePresence>
  </ul>
);

/** One team's side: its name and score, its players (the one up under the beam), and its guesses this round. */
export const TvCsDugout = ({
  team, view, people, score, rows, lit, dim, activeSeatId, flash, animate,
}: {
  team: TeamId;
  view: PublicView;
  people: People;
  score: number;
  rows: TvRow[];
  lit: boolean;
  dim: boolean;
  activeSeatId: string | null;
  /** The pot has just landed: a one-off glow. */
  flash: string | null;
  animate: boolean;
}) => {
  const color = C.team[team];
  const seats = view.seats.filter((s) => s.team === team && !s.left);
  const on = seats.findIndex((s) => s.id === activeSeatId);
  return (
    <div
      data-team={team}
      data-lit={lit || undefined}
      className="absolute flex flex-col rounded-[32px] border-4 px-[26px] py-6 transition-opacity duration-300"
      style={{
        top: DUGOUT.top,
        bottom: DUGOUT.bottom,
        [team === "regulars" ? "left" : "right"]: DUGOUT.side,
        width: DUGOUT.width,
        background: C.panel,
        borderColor: lit ? color : "rgba(255,248,231,0.12)",
        opacity: dim ? 0.5 : 1,
      }}
    >
      {lit ? (
        <div aria-hidden="true" className="pointer-events-none absolute -inset-1 rounded-[32px]" style={{ boxShadow: `0 0 48px ${withAlpha(color, 0.4)}` }} />
      ) : null}
      {flash && animate ? (
        <motion.div
          key={flash}
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 0] }}
          transition={{ duration: 1.1, delay: 0.7, times: [0, 0.3, 1], ease: ["easeOut", "easeInOut"] }}
          className="pointer-events-none absolute -inset-1 rounded-[32px]"
          style={{ boxShadow: `0 0 90px 12px ${color}` }}
        />
      ) : null}
      <p className="flex items-center gap-[14px] font-black" style={{ fontSize: teamNameOf(view, team).length > 12 ? 31 : 40, color }}>
        <TeamMark team={team} className="h-[34px] w-[34px] shrink-0" />
        <span className="truncate">{teamNameOf(view, team)}</span>
      </p>
      <div className="mt-[6px]">
        <TvCsOdometer value={score} size={88} color="#fff" />
      </div>
      <ul className="relative mt-[14px]">
        <span
          aria-hidden="true"
          data-beam={on >= 0 || undefined}
          className="absolute inset-x-0 top-0 [transition:transform_.6s_cubic-bezier(.16,1,.3,1),opacity_.3s] motion-reduce:[transition:none]"
          style={{
            height: PLAYER_ROW,
            transform: `translateY(${Math.max(0, on) * PLAYER_ROW}px)`,
            opacity: on >= 0 ? 1 : 0,
          }}
        >
          <StillGlow color={withAlpha(C.lime, 0.7)} inset="-26px -30px" />
          <span className="absolute inset-0 rounded-[14px]" style={{ background: C.lime }} />
        </span>
        {seats.map((seat, i) => (
          <li
            key={seat.id}
            className="relative truncate px-4 font-extrabold"
            style={{ fontSize: 32, lineHeight: `${PLAYER_ROW}px`, color: i === on ? C.limeInk : seat.here ? "#f1e6ec" : "#8f7d89" }}
          >
            {people[seat.id]?.name || "Player"}
          </li>
        ))}
      </ul>
      <Rail rows={rows} color={color} animate={animate} />
    </div>
  );
};
