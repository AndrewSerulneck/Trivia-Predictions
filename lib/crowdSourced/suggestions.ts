import { availableToSuggest, cleanAnswerText, turnKey } from "@/lib/crowdSourced/engine";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import type { GameState, RejectReason, TeamId } from "@/lib/crowdSourced/types";

/**
 * Suggestions sit beside the game state, not in it: about 170 a game would otherwise each cost a commit and race the
 * answer they were meant to help. The adapter stores one log per game and replaces it when `turnKey` changes.
 */
export interface Suggestion {
  id: string;
  seatId: string;
  team: TeamId;
  text: string;
}

export interface SuggestionLog {
  turnKey: string;
  items: Suggestion[];
}

export const EMPTY_SUGGESTIONS: SuggestionLog = { turnKey: "", items: [] };

export const addSuggestion = (
  state: GameState,
  log: SuggestionLog,
  input: { id: string; seatId: string; turnKey: string; text: string },
  nowMs: number,
): { log: SuggestionLog; reason?: RejectReason } => {
  const key = turnKey(state);
  if (!key) return { log, reason: "wrong_phase" };
  if (input.turnKey !== key) return { log, reason: "stale" };
  if (state.deadlineAt !== null && nowMs > state.deadlineAt) return { log, reason: "too_late" };
  const seat = availableToSuggest(state, input.seatId);
  if (!seat) return { log, reason: "not_your_turn" };
  const text = cleanAnswerText(input.text);
  if (!text) return { log, reason: "empty" };
  const current = log.turnKey === key ? log.items : [];
  if (current.some((s) => s.id === input.id)) return { log, reason: "already_answered" };
  if (current.filter((s) => s.seatId === seat.id).length >= RULES.suggestionsPerTurn) return { log, reason: "full" };
  return { log: { turnKey: key, items: [...current, { id: input.id, seatId: seat.id, team: seat.team, text }] } };
};

/** The only way a player reads suggestions: their own team's, for the turn being played. */
export const suggestionsFor = (state: GameState, log: SuggestionLog, seatId: string): Suggestion[] => {
  const seat = state.seats.find((s) => s.id === seatId && !s.left);
  const key = turnKey(state);
  if (!seat || !key || log.turnKey !== key) return [];
  return log.items.filter((s) => s.team === seat.team);
};
