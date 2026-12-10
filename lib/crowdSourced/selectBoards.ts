import { seededRandom, seededShuffle } from "@/lib/crowdSourced/random";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { isPlayableBoard } from "@/lib/crowdSourced/scoring";
import type { Board } from "@/lib/crowdSourced/types";

export interface BoardSelection {
  boards: Board[];
  /** Three questions, plus a tiebreaker when the pool has a ninth board. */
  closingBoards: Board[];
}

/**
 * Picks one game's questions (plan §6). Unseen boards first, then the least recently seen; about half spicy; one per
 * topic. The style split bends before freshness does, and freshness before the topic rule, which bends only when the
 * pool has too few topics to fill a game. `lastSeenAt` is the latest time ANY player in this game saw that board.
 */
export const selectBoards = (
  pool: readonly Board[],
  lastSeenAt: Readonly<Record<string, number>>,
  seed: number,
  nowMs: number,
): BoardSelection | null => {
  const random = seededRandom(seed);
  const needed = RULES.boardsPerGame + RULES.closingQuestions;
  const recentSince = nowMs - RULES.recentBoardDays * 24 * 60 * 60 * 1000;
  const seen = (board: Board): number => lastSeenAt[board.id] ?? Number.NEGATIVE_INFINITY;

  // Sort by id first, so the same pool in another order picks the same game.
  const unique = [...new Map(pool.map((b) => [b.id, b])).values()]
    .filter(isPlayableBoard)
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  if (unique.length < needed) return null;
  const shuffled = seededShuffle(unique, random);
  const fresh = shuffled.filter((b) => seen(b) < recentSince);
  const stale = shuffled.filter((b) => seen(b) >= recentSince).sort((a, b) => seen(a) - seen(b));

  const picked: Board[] = [];
  const quota = needed / 2;
  const take = (from: readonly Board[], balanceStyle: boolean, uniqueTopic: boolean, limit: number): void => {
    for (const board of from) {
      if (picked.length >= limit) return;
      if (picked.includes(board)) continue;
      if (uniqueTopic && picked.some((p) => p.topic === board.topic)) continue;
      if (balanceStyle && picked.filter((p) => p.style === board.style).length >= quota) continue;
      picked.push(board);
    }
  };
  const fill = (limit: number): void => {
    take(fresh, limit === needed, true, limit);
    take(fresh, false, true, limit);
    take(stale, limit === needed, true, limit);
    take(stale, false, true, limit);
    take(fresh, false, false, limit);
    take(stale, false, false, limit);
  };
  fill(needed);
  const main = seededShuffle(picked, random);
  fill(needed + 1);
  const tiebreaker = picked.slice(needed);

  return {
    boards: main.slice(0, RULES.boardsPerGame),
    closingBoards: [...main.slice(RULES.boardsPerGame), ...tiebreaker],
  };
};
