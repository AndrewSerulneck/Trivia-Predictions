"use client";

import { useEffect } from "react";
import { formatScreenCountdown } from "@/components/venue-screen/ScreenCountdown";
import { useFx } from "@/components/venue-screen/fx/useFx";
import { appDockClearArea, TV_APP_DOCK_STAGE } from "@/components/venue-screen/TvAppDock";
import type { CrowdSourcedTvNight } from "@/lib/crowdSourced/tv";
import type { VenueScreenState } from "@/lib/venueScreen";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

type CrowdSourcedState = Extract<VenueScreenState, { mode: "crowd-sourced" }>;

const PLACE = ["1st", "2nd", "3rd"];
const STAGE_WIDTH = 2304;
const PANEL_PAD_X = 72;

const titleOf = (night: CrowdSourcedTvNight): string => {
  if (night.phase === "waiting") return "Game night";
  if (night.phase === "over") {
    const winners = night.result?.winners ?? [];
    return winners.length ? `${winners.join(" and ")} win` : "Game night";
  }
  return night.phase === "break" ? `Round ${night.round} done` : `Round ${night.round}`;
};

/**
 * A Crowd Sourced game night on the bar's TV (docs/crowd-sourced-plan.md Phase 15, D124): the teams and their totals, never
 * one table's game. Who is in, before it starts; the standings, between and during rounds; the winners, at the end.
 */
export function TvCrowdSourcedNight({
  state,
  night,
  nowMs,
}: {
  state: CrowdSourcedState;
  night: CrowdSourcedTvNight;
  nowMs: number;
}) {
  const fx = useFx();
  const over = night.phase === "over";
  const waiting = night.phase === "waiting";
  const sincePoll = Math.max(0, nowMs - state.updatedAt);
  const next = !over && night.deadlineAt !== null ? Math.max(0, (night.deadlineAt - night.serverNowMs - sincePoll) / 1000) : null;
  const two = night.teams.length > 6;

  useEffect(() => {
    if (!over || !night.result?.winners.length) return;
    fx.shower({ key: `csn:${night.nightId}:final`, area: appDockClearArea(), kind: "confetti", colors: ["#BEF264", "#FFF1C9", "#7DD3FC", "#FB923C"] });
  }, [fx, over, night.nightId, night.result]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-10 px-[72px] pb-12 pt-10">
      <div className="flex shrink-0 items-end justify-between gap-12">
        <div className="flex flex-col gap-3">
          {titleOf(night) === "Game night" ? null : <p className={`text-[36px] font-extrabold ${THEME.accent}`}>Game night</p>}
          <h2 className="text-balance break-words text-[96px] font-black leading-none text-white">{titleOf(night)}</h2>
        </div>
        {next !== null && next > 0 ? (
          <div className="flex shrink-0 flex-col items-end gap-2">
            <p className="text-[32px] font-extrabold text-slate-300">{waiting ? "Starts in" : "Next round in"}</p>
            <p className="text-[88px] font-black leading-none tabular-nums text-white">{formatScreenCountdown(next)}</p>
          </div>
        ) : null}
      </div>
      {waiting ? <p className="shrink-0 text-[48px] font-extrabold text-slate-100">Pick a team on your phone.</p> : null}
      {/* The list keeps left of the corner QR. */}
      <ol
        className={`grid min-h-0 flex-1 content-start gap-x-12 gap-y-4 ${two ? "grid-cols-2" : "grid-cols-1"}`}
        style={{ marginRight: STAGE_WIDTH - TV_APP_DOCK_STAGE.left + 24 - PANEL_PAD_X }}
      >
        {night.teams.map((team) => (
          <li
            key={team.name}
            className={`flex items-center gap-8 rounded-[28px] border-4 bg-slate-950/70 px-8 ${two ? "py-3" : "py-5"} ${team.place === 1 && !waiting ? "border-lime-300" : "border-slate-800"}`}
          >
            {waiting ? null : (
              <span className={`w-[110px] shrink-0 text-[44px] font-black ${team.place === 1 ? THEME.accent : "text-slate-300"}`}>
                {PLACE[team.place - 1] ?? `${team.place}th`}
              </span>
            )}
            <div className="flex min-w-0 flex-1 flex-col">
              <p className="truncate text-[48px] font-black leading-tight text-white">{team.name}</p>
              <p className="truncate text-[30px] font-extrabold text-slate-300">
                {team.against ? `vs. ${team.against}` : team.players.join(", ")}
              </p>
            </div>
            {waiting ? null : <span className="shrink-0 text-[64px] font-black tabular-nums text-white">{team.total}</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}
