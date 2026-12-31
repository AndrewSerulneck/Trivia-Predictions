/** What the final screen says about one player, from the server's own numbers (docs/live-trivia-phone-hierarchy-plan.md, Phase 7). Pure. */

type Standing = { userId: string; totalPoints: number };
type Round = { correctCount: number; totalAnswered: number; points: number };

const ordinal = (place: number): string => {
  const teens = place % 100 >= 11 && place % 100 <= 13;
  return `${place}${teens ? "th" : ["th", "st", "nd", "rd"][place % 10] ?? "th"}`;
};

/** null: they sent nothing all game, so they have no place. */
export const liveTriviaResult = ({ board, rank, rounds }: { board: readonly Standing[]; rank: number | null; rounds: readonly Round[] }, viewerId: string) => {
  if (rank === null) return null;
  // The rounds cover the whole field; the board only its top.
  const points = rounds.length ? rounds.reduce((sum, round) => sum + round.points, 0) : board.find((entry) => entry.userId === viewerId)?.totalPoints ?? 0;
  const answered = rounds.reduce((sum, round) => sum + round.totalAnswered, 0);
  const correct = rounds.reduce((sum, round) => sum + round.correctCount, 0);
  // Everyone on 0 shares 1st place, and nobody won.
  const won = rank === 1 && points > 0;
  return {
    rank,
    points,
    won,
    correctRate: answered ? Math.round((correct / answered) * 100) : 0,
    place: won ? "You won!" : `${ordinal(rank)} place`,
  };
};
