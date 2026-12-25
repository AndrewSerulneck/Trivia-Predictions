import { TeamMark } from "@/components/crowd-sourced/TeamMark";
import type { TeamId } from "@/lib/crowdSourced/types";
import { teamNameOf, teamsUp, type GameNow } from "@/lib/crowdSourced/words";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

const Side = ({ team, label, score, up, mine, later }: { team: TeamId; label: string; score: number; up: boolean; mine: boolean; later: boolean }) => {
  const right = team === "walk_ins";
  return (
    <div
      data-up={up || undefined}
      className={`flex min-w-0 flex-col border-b-[3px] transition-colors duration-300 ${later ? "delay-[1700ms]" : ""} pb-1 ${right ? "items-end" : "items-start"} ${up ? THEME.line[team] : THEME.line.off}`}
    >
      <span className={`flex max-w-full items-center gap-1.5 text-footnote font-extrabold ${THEME.teams[team].text} ${right ? "flex-row-reverse" : ""}`}>
        <TeamMark team={team} className="h-2.5 w-2.5 shrink-0" />
        <span data-name className="min-w-0 truncate">{label}</span>
      </span>
      <span className={`flex items-baseline gap-1.5 text-[24px] font-black leading-[26px] tabular-nums ${right ? "flex-row-reverse" : ""}`}>
        <span data-fx={`score-${team}`} className="inline-block">
          {score}
        </span>
        {mine ? <span className={`text-footnote font-black !leading-none ${THEME.accent}`}>You</span> : null}
      </span>
    </div>
  );
};

/** Both scores, whose team this player is on, and whose turn it is. The clock is the ring under the question. */
export const ScoreBar = ({ game }: { game: GameNow }) => {
  const { view, me } = game;
  const up = teamsUp(view);
  const side = (team: TeamId) => <Side team={team} label={teamNameOf(view, team)} score={view.scores[team]} up={up.includes(team)} mine={me?.team === team} later={view.phase === "tip_off_reveal"} />;
  return (
    <div className="grid min-w-0 flex-1 grid-cols-2 items-center gap-6">
      {side("regulars")}
      {side("walk_ins")}
    </div>
  );
};
