"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CrowdStage } from "@/components/crowd-sourced/CrowdStage";
import { TeamMark } from "@/components/crowd-sourced/TeamMark";
import { fitPlay, playFor, sceneOf } from "@/components/crowd-sourced/fx/plays";
import { createStageEngine } from "@/components/crowd-sourced/fx/stage";
import { TvCsLobby } from "@/components/venue-screen/crowdSourced/TvCsLobby";
import { TvCsRound } from "@/components/venue-screen/crowdSourced/TvCsRound";
import { TvCrowdSourcedNight } from "@/components/venue-screen/TvCrowdSourcedNight";
import { useFx } from "@/components/venue-screen/fx/useFx";
import { CROWD_SOURCED_TEAMS } from "@/lib/crowdSourced/rules";
import { tvFinish, tvWords, type CrowdSourcedTvGame } from "@/lib/crowdSourced/tv";
import { TEAM_IDS, type TeamId } from "@/lib/crowdSourced/types";
import type { PublicView } from "@/lib/crowdSourced/view";
import {
  bestAnswerWords,
  duoCards,
  halftimeSub,
  leaning,
  lightsOn,
  nameOf,
  showsClock,
  stageGroups,
  teamsUp,
  type GameNow,
  type Tone,
} from "@/lib/crowdSourced/words";
import type { VenueScreenState } from "@/lib/venueScreen";
import { tvShot } from "@/lib/venueScreenCrowdSourcedRound";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

type CrowdSourcedState = Extract<VenueScreenState, { mode: "crowd-sourced" }>;

/** Confetti in the winning side's colours (the phone's `TEAM_FILL`, `ACCENT_FILL`). */
const CONFETTI: Record<TeamId | "tie", readonly string[]> = {
  regulars: ["#7DD3FC", "#FFF1C9", "#BEF264"],
  walk_ins: ["#FB923C", "#FFF1C9", "#BEF264"],
  tie: ["#7DD3FC", "#FB923C", "#BEF264"],
};

const teamName = (team: TeamId): string => CROWD_SOURCED_TEAMS[team].name;

/** The seconds left on the game's clock, counted on the TV between polls (D123). */
const secondsLeft = (state: CrowdSourcedState, view: PublicView, nowMs: number, serverNowMs: number): number => {
  if (view.deadlineAt === null) return 0;
  const sincePoll = Math.max(0, nowMs - state.updatedAt);
  return Math.max(0, Math.ceil((view.deadlineAt - serverNowMs - sincePoll) / 1000));
};

/**
 * Plays the crowd's moment once, as the phones do, but with no sound, haptics or screen effects: only the people move
 * (docs/crowd-sourced-plan.md D122). Each moment is claimed through the display's gate, so a poll or a reload never plays
 * it again, and nothing plays while the display's effects are off.
 */
const useTvStage = (tv: CrowdSourcedTvGame, game: GameNow) => {
  const fx = useFx();
  const [stage] = useState(createStageEngine);
  const before = useRef<PublicView | null>(null);
  const shown = useRef("");
  useLayoutEffect(() => {
    const prev = before.current;
    before.current = tv.view;
    const scene = sceneOf(game);
    const key = JSON.stringify(scene);
    const fresh = prev?.moment !== tv.view.moment;
    if (!fresh && key === shown.current) return;
    shown.current = key;
    const claimed = fresh && fx.tier() !== "off" && fx.moment(`cs:${tv.gameId}:${tv.view.moment}`) === "play";
    const whole = claimed ? playFor(prev, game, [tv.view.moment]) : null;
    const left = tv.view.deadlineAt === null ? Infinity : tv.view.deadlineAt - tv.serverNowMs;
    const play = whole ? fitPlay(whole, left) : null;
    stage.show(scene, play);
  }, [fx, game, stage, tv]);
  return stage;
};

const toneClass = (tone: Tone): string => THEME.tone[tone];

/** `compact`: name and score only, while the two answers take the room below. */
const TeamPanel = ({ game, team, up, compact }: { game: GameNow; team: TeamId; up: boolean; compact: boolean }) => {
  const { view } = game;
  const active = view.board?.activeSeatId ?? null;
  const seats = view.seats.filter((s) => s.team === team && !s.left);
  return (
    <div
      className={`flex flex-col gap-4 rounded-[32px] border-4 bg-slate-950/70 px-9 py-7 ${up ? THEME.line[team] : THEME.line.off}`}
    >
      <div className="flex items-center justify-between gap-6">
        <p className={`flex items-center gap-4 text-[44px] font-black ${THEME.teams[team].text}`}>
          <TeamMark team={team} className="h-9 w-9" />
          {teamName(team)}
        </p>
        <p className="text-[76px] font-black leading-none tabular-nums text-white">{view.scores[team]}</p>
      </div>
      <ul className={`grid grid-cols-2 gap-x-6 gap-y-1 ${compact ? "hidden" : ""}`}>
        {seats.map((seat) => (
          <li
            key={seat.id}
            className={`truncate text-[34px] font-extrabold ${seat.id === active ? THEME.accent : seat.here ? "text-slate-100" : "text-slate-500"}`}
          >
            {nameOf(game, seat.id)}
          </li>
        ))}
      </ul>
    </div>
  );
};

const Duo = ({ game }: { game: GameNow }) => (
  <div className="grid grid-cols-2 gap-6">
    {duoCards(game).map((card) => (
      <div
        key={card.key}
        className={`flex min-w-0 flex-col gap-1 rounded-[28px] border-4 bg-slate-950/70 px-7 py-5 ${card.won ? THEME.line[card.team] : THEME.line.off}`}
      >
        <p className={`flex items-center gap-3 truncate text-[30px] font-extrabold ${THEME.teams[card.team].text}`}>
          <TeamMark team={card.team} className="h-6 w-6" />
          <span className="truncate">{card.who}</span>
        </p>
        <p className="line-clamp-2 break-words text-[44px] font-black leading-[1.1] text-white">{card.answer}</p>
        <p className={`text-[34px] font-extrabold ${card.hit ? THEME.accent : THEME.sub}`}>{card.result}</p>
      </div>
    ))}
  </div>
);

/** Two big scores for the screens without a question. */
const Totals = ({ view }: { view: PublicView }) => (
  <div className="flex items-end justify-center gap-24">
    {TEAM_IDS.map((team) => (
      <div key={team} className="flex flex-col items-center gap-2">
        <p className={`flex items-center gap-4 text-[52px] font-black ${THEME.teams[team].text}`}>
          <TeamMark team={team} className="h-10 w-10" />
          {teamName(team)}
        </p>
        <p className="text-[140px] font-black leading-none tabular-nums text-white">{view.scores[team]}</p>
      </div>
    ))}
  </div>
);

const Interval = ({ game, title, sub, tone }: { game: GameNow; title: string; sub: string; tone: Tone }) => {
  const best = game.view.phase === "complete" ? bestAnswerWords(game) : null;
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-14 px-24 text-center">
      <div className="flex flex-col gap-4">
        <h2 className={`text-[120px] font-black leading-none ${toneClass(tone)}`}>{title}</h2>
        {sub ? <p className="text-[48px] font-extrabold text-slate-200">{sub}</p> : null}
      </div>
      <Totals view={game.view} />
      {best ? (
        <p className="text-[44px] font-extrabold text-slate-200">
          Best answer <span className={THEME.accent}>{best.answer}</span> · {best.who}
        </p>
      ) : null}
    </div>
  );
};

/** Halftime, Closing Time and the end. */
const FinaleScreen = ({ state, tv, nowMs }: { state: CrowdSourcedState; tv: CrowdSourcedTvGame; nowMs: number }) => {
  const game = useMemo<GameNow>(() => ({ view: tv.view, people: tv.people, me: null }), [tv]);
  const stage = useTvStage(tv, game);
  const fx = useFx();
  const { view } = game;
  const words = tvWords(tv);
  const winners = view.result?.winners ?? [];
  const side: TeamId | "tie" = winners.length === 1 ? winners[0] : "tie";

  useEffect(() => {
    if (view.phase !== "complete") return;
    fx.shower({ key: `cs:${tv.gameId}:final`, kind: "confetti", colors: CONFETTI[side] });
  }, [fx, tv.gameId, view.phase, side]);

  if (view.phase === "complete") return <Interval game={game} {...tvFinish(tv)} />;
  if (view.phase === "halftime") return <Interval game={game} title="Halftime" sub={halftimeSub(view)} tone="accent" />;
  if (!words) return null;

  const asked = view.closing ?? view.board;
  const up = teamsUp(view);
  const clock = showsClock(view) ? secondsLeft(state, view, nowMs, tv.serverNowMs) : null;
  const duo = view.phase === "tip_off_reveal" || view.phase === "closing_reveal";
  const long = words.question.length > 90;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-8 px-[72px] pb-12 pt-10">
      <div className="flex shrink-0 items-start justify-between gap-12">
        <div className="flex min-w-0 flex-col gap-3">
          <p className={`text-[36px] font-extrabold ${THEME.accent}`}>{words.eyebrow}</p>
          <h2 className={`line-clamp-2 text-pretty font-black leading-[1.1] text-white ${long ? "text-[58px]" : "text-[72px]"}`}>
            {words.question}
          </h2>
        </div>
        {clock !== null ? (
          <p
            className={`shrink-0 rounded-[28px] border-4 px-8 py-3 text-[88px] font-black leading-none tabular-nums ${clock <= 5 ? "border-amber-400 text-amber-400" : "border-slate-700 text-white"}`}
          >
            {clock}
          </p>
        ) : null}
      </div>
      <div className="flex min-h-0 flex-1 gap-14">
        <div className="flex min-h-0 w-[1240px] shrink-0 flex-col gap-5">
          <CrowdStage
            fit="tv"
            className="min-h-0 flex-1"
            stage={stage}
            groups={stageGroups(view)}
            slots={asked ? asked.answers.length : 0}
            lights={lightsOn(view)}
            lean={leaning(view)}
            leanLater={view.phase === "turn_result"}
            dark={view.phase === "closing_intro"}
          />
          {words.left || words.stake ? (
            <p className="flex shrink-0 justify-between gap-6 text-[36px] font-extrabold">
              <span className="text-slate-200">{words.left}</span>
              <span className={THEME.warm}>{words.stake}</span>
            </p>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-6">
          {TEAM_IDS.map((team) => (
            <TeamPanel key={team} game={game} team={team} up={up.includes(team)} compact={duo} />
          ))}
          <div className="mt-auto flex flex-col gap-3">
            {duo ? <Duo game={game} /> : null}
            {words.headline ? (
              <p className={`line-clamp-2 text-[56px] font-black leading-[1.1] ${toneClass(words.tone)}`}>{words.headline}</p>
            ) : null}
            {words.sub ? <p className="line-clamp-2 text-[38px] font-extrabold text-slate-200">{words.sub}</p> : null}
          </div>
        </div>
      </div>
    </div>
  );
};

const GameScreen = ({ state, tv, nowMs }: { state: CrowdSourcedState; tv: CrowdSourcedTvGame; nowMs: number }) => {
  if (tv.view.phase === "lobby") return <TvCsLobby tv={tv} />;
  if (tvShot(tv.view)) return <TvCsRound tv={tv} updatedAt={state.updatedAt} nowMs={nowMs} />;
  return <FinaleScreen state={state} tv={tv} nowMs={nowMs} />;
};

/** Crowd Sourced on the bar's TV (docs/crowd-sourced-plan.md Phase 15): a game night, or one pick-up game. */
export function CrowdSourcedTvScreen({ state, nowMs }: { state: CrowdSourcedState; nowMs: number }) {
  const tv = state.crowdSourced;
  return tv.kind === "night" ? (
    <TvCrowdSourcedNight state={state} night={tv} nowMs={nowMs} />
  ) : (
    <GameScreen state={state} tv={tv} nowMs={nowMs} />
  );
}

export default CrowdSourcedTvScreen;
