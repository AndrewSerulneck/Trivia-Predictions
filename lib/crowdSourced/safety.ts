// Report and block (docs/crowd-sourced-plan.md Phase 12.1, D154): what a player typed, and hiding it from somebody who
// asked not to see it. Everybody in a game is sent the same message, so the hiding happens on the phone, here.
import type { GamePayload } from "@/lib/crowdSourced/live";
import type { SuggestionLog } from "@/lib/crowdSourced/suggestions";
import { TEAM_IDS, type GameState } from "@/lib/crowdSourced/types";
import type { PublicView, SeatView } from "@/lib/crowdSourced/view";

export const REPORT_RULES = {
  /** Different things one player typed that a report carries, the latest ones. */
  maxTexts: 30,
  /** Longer than any answer or team name can be. */
  maxChars: 80,
  /** Reports one player can send in a day. */
  perDay: 20,
} as const;

/** What each seat typed, as far as this phone has been shown. */
export type TextsSeen = Readonly<Record<string, readonly string[]>>;

const typedIn = (view: PublicView, me: SeatView | null): { seatId: string; text: string | null }[] => [
  ...(view.board?.tipOffResult?.judged ?? []),
  ...(view.board?.turnResult ? [view.board.turnResult] : []),
  ...(view.board?.swingResult ? [view.board.swingResult] : []),
  ...(view.closing?.result?.judged ?? []),
  ...(me?.suggestions ?? []),
];

/** Adds what is on screen now. The same object when there is nothing new. */
export const noteTexts = (seen: TextsSeen, { view, me }: Pick<GamePayload, "view" | "me">): TextsSeen => {
  let next = seen;
  for (const { seatId, text } of typedIn(view, me)) {
    const before = next[seatId] ?? [];
    if (!text || before.includes(text)) continue;
    next = { ...next, [seatId]: [...before, text].slice(-REPORT_RULES.maxTexts) };
  }
  return next;
};

/** For support only: an answer still secret is in it. Everything the server still holds that this seat typed: the round, or the Closing Time question, being played. */
export const typedBy = (state: GameState, ideas: SuggestionLog | null, seatId: string): { teamName: string | null; typed: string[] } => {
  const { board, closing, judging } = state;
  const named = TEAM_IDS.find((team) => state.teamNamers?.[team] === seatId);
  const texts = [
    ...(board?.log ?? []),
    ...(board?.tipOff ?? []),
    ...(board?.tipOffResult?.judged ?? []),
    ...(closing?.submissions ?? []),
    ...(judging?.submissions ?? []),
    ...(ideas?.items ?? []),
  ].flatMap((entry) => (entry.seatId === seatId && entry.text ? [entry.text] : []));
  return { teamName: named ? state.teamNames?.[named] ?? null : null, typed: [...new Set(texts)].slice(-REPORT_RULES.maxTexts) };
};

/**
 * The game as shown to a player who hid these seats: no name, nothing they typed, and their side goes by the game's own
 * name if they named it. An answer on the stage stays: those are the game's own words.
 */
export const hideSeats = <T extends Pick<GamePayload, "view" | "people" | "me">>(game: T, seats: readonly string[]): T => {
  if (seats.length === 0) return game;
  const hidden = new Set(seats);
  const { view, me } = game;
  const wipe = <J extends { seatId: string; text: string | null }>(judged: J): J => (hidden.has(judged.seatId) ? { ...judged, text: null } : judged);
  const teamName = (team: (typeof TEAM_IDS)[number]): string | null => {
    const namer = view.teamNamers[team];
    return namer !== null && hidden.has(namer) ? null : view.teamNames[team];
  };
  const { board, closing } = view;
  return {
    ...game,
    people: Object.fromEntries(Object.entries(game.people).filter(([seatId]) => !hidden.has(seatId))),
    me: me && { ...me, suggestions: me.suggestions.filter((idea) => !hidden.has(idea.seatId)) },
    view: {
      ...view,
      teamNames: { regulars: teamName("regulars"), walk_ins: teamName("walk_ins") },
      board: board && {
        ...board,
        tipOffResult: board.tipOffResult && { ...board.tipOffResult, judged: board.tipOffResult.judged.map(wipe) },
        turnResult: board.turnResult && wipe(board.turnResult),
        swingResult: board.swingResult && wipe(board.swingResult),
      },
      closing: closing && { ...closing, result: closing.result && { ...closing.result, judged: closing.result.judged.map(wipe) } },
    },
  };
};
