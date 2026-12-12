// The moments a phone plays once and never again (docs/crowd-sourced-plan.md Phase 7 step 3). Phase 8 animates them.
import type { PublicView } from "@/lib/crowdSourced/view";

/** A moment older than this when the phone first hears of it has passed: a return or a reconnect replays nothing. */
export const MOMENT_FRESH_MS = 2_500;

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);

/** Every moment a view shows evidence of, oldest first. The same keys the engine uses. */
export const momentsIn = (view: PublicView): string[] => {
  const { board } = view;
  if (!board) return [view.moment];
  // The answers nobody found come out together, as the reveal's own moment.
  const found = board.answers.filter((a) => a.shown?.by).length;
  return [
    ...range(found).map((n) => `board:${board.number}:answer:${n}`),
    ...range(board.misses).map((n) => `board:${board.number}:miss:${n}`),
    view.moment,
  ];
};

export interface MomentLog {
  seen: ReadonlySet<string>;
  /** The moments the latest view brought, to play now. */
  now: readonly string[];
}

/** What a phone that has just opened the game has missed: all of it. */
export const openMoments = (view: PublicView): MomentLog => ({ seen: new Set(momentsIn(view)), now: [] });

export const hearMoments = (log: MomentLog, view: PublicView, serverNowMs: number): MomentLog => {
  const news = momentsIn(view).filter((key) => !log.seen.has(key));
  if (news.length === 0) return log;
  const fresh = serverNowMs - view.phaseStartedAt <= MOMENT_FRESH_MS;
  return { seen: new Set([...log.seen, ...news]), now: fresh ? news : [] };
};
