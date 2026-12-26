import { Trophy } from "lucide-react";
import { BARE_BUTTON_CLASS, Chevron } from "@/components/owner/results/resultsUi";
import { winnersLabel } from "@/lib/ownerHistoryDisplay";
import { getResultsCompetition } from "@/lib/results/competitions";
import { resultsDayLabel, resultsTimeLabel } from "@/lib/results/resultsDisplay";
import { RESULTS_THEME } from "@/lib/themeTokens";
import type { ResultsGameRow } from "@/lib/results/types";

// One row per game: the date, the game and who won. Scores and prizes live in the game's screen.
const WinnerLine = ({ game }: { game: ResultsGameRow }) => {
  if (game.inProgress || game.winners.length === 0) {
    return (
      <div className={`mt-0.5 text-sm font-bold ${RESULTS_THEME.secondary}`}>{game.inProgress ? "Playing now" : "Nobody scored"}</div>
    );
  }
  return (
    <div className={`mt-0.5 flex items-center gap-1.5 text-sm font-bold ${RESULTS_THEME.winner}`}>
      <Trophy className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span className="sr-only">Winner: </span>
      <span className="min-w-0 break-words">{winnersLabel(game.winners)}</span>
    </div>
  );
};

export const ResultsGameCard = ({ game, sharesDate, timeZone, onOpenGame }: {
  game: ResultsGameRow;
  /** Another game is on the same date: say when this one started. */
  sharesDate: boolean;
  timeZone: string | null;
  onOpenGame: () => void;
}) => {
  const time = sharesDate ? resultsTimeLabel(game.startsAt, timeZone) : null;
  const competition = getResultsCompetition(game.competitionId);
  const name = (!competition?.usesGameTitle && competition?.label) || game.title || competition?.label;
  return (
    <button type="button" onClick={onOpenGame} className={BARE_BUTTON_CLASS}>
      <div className="flex min-h-16 items-center gap-3 py-3">
        <div className={`w-14 shrink-0 self-start text-sm font-extrabold leading-6 ${RESULTS_THEME.secondary}`}>
          {resultsDayLabel(game.date)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="break-words font-extrabold text-ht-primary">{time ? `${name} · ${time}` : name}</div>
          <WinnerLine game={game} />
        </div>
        <Chevron />
      </div>
    </button>
  );
};
