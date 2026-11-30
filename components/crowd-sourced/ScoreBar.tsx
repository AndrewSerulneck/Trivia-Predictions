import { Countdown } from "@/components/crowd-sourced/Countdown";
import { TeamMark } from "@/components/crowd-sourced/TeamMark";
import { CROWD_SOURCED_TEAMS } from "@/lib/crowdSourced/rules";
import type { TeamId } from "@/lib/crowdSourced/types";
import { showsClock, teamsUp, type GameNow } from "@/lib/crowdSourced/words";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

const Side = ({ team, score, up, mine, later }: { team: TeamId; score: number; up: boolean; mine: boolean; later: boolean }) => {
  const right = team === "walk_ins";
  return (
    <div
      data-up={up || undefined}
      className={`flex min-w-0 flex-col border-b-[3px] transition-colors duration-300 ${later ? "delay-[1700ms]" : ""} pb-1 ${right ? "items-end" : "items-start"} ${up ? THEME.line[team] : THEME.line.off}`}
    >
      <span className={`flex items-center gap-1.5 text-footnote font-extrabold ${THEME.teams[team].text} ${right ? "flex-row-reverse" : ""}`}>
        <TeamMark team={team} className="h-2.5 w-2.5" />
        {CROWD_SOURCED_TEAMS[team].name}
      </span>
      <span className={`flex items-baseline gap-1.5 text-[24px] font-black leading-[26px] tabular-nums ${right ? "flex-row-reverse" : ""}`}>
        <span data-fx={`score-${team}`} className="inline-block">
          {score}
        </span>
        {mine ? <span className={`text-footnote font-black ${THEME.accent}`}>You</span> : null}
      </span>
    </div>
  );
};

/** Both scores, whose team this player is on, whose turn it is, and the clock. */
export const ScoreBar = ({ game, offsetMs }: { game: GameNow; offsetMs: number }) => {
  const { view, me } = game;
  const up = teamsUp(view);
  const side = (team: TeamId) => <Side team={team} score={view.scores[team]} up={up.includes(team)} mine={me?.team === team} later={view.phase === "tip_off_reveal"} />;
  return (
    <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_56px_minmax(0,1fr)] items-center gap-1">
      {side("regulars")}
      <span className={`text-center text-[24px] font-black ${THEME.clock}`}>
        {showsClock(view) && view.deadlineAt !== null ? <Countdown deadlineAt={view.deadlineAt} offsetMs={offsetMs} /> : null}
      </span>
      {side("walk_ins")}
    </div>
  );
};
