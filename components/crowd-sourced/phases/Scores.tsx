import { TeamMark } from "@/components/crowd-sourced/TeamMark";
import { TEAM_IDS } from "@/lib/crowdSourced/types";
import { teamNameOf, type GameNow } from "@/lib/crowdSourced/words";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

/** Both scores, big: halftime and the finish. */
export const Scores = ({ game: { view, me } }: { game: GameNow }) => (
  <div data-fx="totals" className="grid shrink-0 grid-cols-2 gap-2.5 text-center">
    {TEAM_IDS.map((team) => (
      <div key={team} className={`min-w-0 px-2 py-2.5 ${THEME.panel}`}>
        <p className={`flex items-center justify-center gap-1.5 text-[15px] font-extrabold ${THEME.teams[team].text}`}>
          <TeamMark team={team} className="h-2.5 w-2.5 shrink-0" />
          <span data-name className="min-w-0 truncate">{teamNameOf(view, team)}</span>
          {me?.team === team ? <span className={`shrink-0 ${THEME.accent}`}>You</span> : null}
        </p>
        <p className="text-[40px] font-black leading-[46px] tabular-nums group-data-[give~=title]/frame:text-[32px] group-data-[give~=title]/frame:leading-[36px]">{view.scores[team]}</p>
      </div>
    ))}
  </div>
);
