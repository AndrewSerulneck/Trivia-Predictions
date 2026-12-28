// What one phone works out for itself from the public view, because a channel message carries no `me`
// (docs/crowd-sourced-plan.md §7). tests/lib.crowdSourced.client.test.ts holds it equal to the server's seatView.
import { ADVANCE_STAGGER_MS } from "@/lib/crowdSourced/live";
import { CROWD_SOURCED_RULES as RULES, endGraceMs } from "@/lib/crowdSourced/rules";
import type { Phase, TeamId } from "@/lib/crowdSourced/types";
import type { PublicView, SeatView } from "@/lib/crowdSourced/view";

export type Idea = SeatView["suggestions"][number];

/** An idea and the turn it was for, as the team channel carries it. */
export interface HeardIdea {
  turnKey: string;
  suggestion: Idea;
}

/** What this phone sent, and to which question. */
export interface SentAnswer {
  askKey: string;
  text: string;
}

const OPEN_PHASES: ReadonlySet<Phase> = new Set<Phase>(["tip_off", "turn", "swing", "closing"]);

/** The phases that wait for somebody's answer. */
export const isOpenPhase = (phase: Phase): boolean => OPEN_PHASES.has(phase);

/** This player has a box to type in: an answer, or ideas for whoever is up. */
export const hasBox = (phase: Phase, me: SeatView | null): boolean => isOpenPhase(phase) && me !== null && (me.canSubmit || me.suggestionsLeft > 0);

export const isOverPhase = (phase: Phase): boolean => phase === "complete" || phase === "abandoned";

export const otherSide = (team: TeamId): TeamId => (team === "regulars" ? "walk_ins" : "regulars");

export const teamOf = (view: PublicView, seatId: string | null): TeamId | null =>
  view.seats.find((s) => s.id === seatId)?.team ?? null;

/** What is being judged. The view doesn't say, so that nobody learns more than the screen shows. */
export const askedBy = (view: PublicView): "closing" | "tip_off" | "turn" | "swing" => {
  if (view.closing) return "closing";
  if (!view.board?.holder) return "tip_off";
  return teamOf(view, view.board.activeSeatId) === view.board.holder ? "turn" : "swing";
};

/** Names one question put to one player. The same while it is judged, and after a retry. */
export const askKey = (view: PublicView): string => {
  const { board, closing } = view;
  if (closing) return `closing:${closing.number}`;
  if (!board) return "";
  if (!board.holder) return `tip_off:${board.number}:${board.pair}`;
  return `turn:${board.number}:${board.activeSeatId}:${board.misses}:${board.answers.filter((a) => a.shown).length}`;
};

const asked = (view: PublicView, seatId: string, team: TeamId): boolean => {
  const { board, closing } = view;
  switch (view.phase) {
    case "closing":
      return closing !== null && !closing.answered.includes(seatId);
    case "tip_off":
      return board !== null && board.openers[team] === seatId && !board.answered.includes(team);
    case "turn":
    case "swing":
      return board?.activeSeatId === seatId;
    default:
      return false;
  }
};

/** This phone's `me`, from the latest view. Null when the seat isn't in the game any more. */
export const seatNow = (
  view: PublicView,
  seatId: string,
  heard: readonly HeardIdea[],
  sent: SentAnswer | null,
): SeatView | null => {
  const seat = view.seats.find((s) => s.id === seatId);
  if (!seat) return null;
  const suggestions = view.turnKey && !seat.left ? heard.filter((h) => h.turnKey === view.turnKey).map((h) => h.suggestion) : [];
  const active = view.turnKey ? view.board?.activeSeatId ?? null : null;
  const canHelp = active !== null && active !== seatId && teamOf(view, active) === seat.team && !seat.left;
  const canSubmit = !seat.left && asked(view, seatId, seat.team);
  return {
    seatId,
    team: seat.team,
    isHost: view.hostSeatId === seatId,
    canSubmit,
    suggestionsLeft: canHelp ? Math.max(0, RULES.suggestionsPerTurn - suggestions.filter((s) => s.seatId === seatId).length) : 0,
    suggestions,
    myAnswer: sent && !canSubmit && sent.askKey === askKey(view) ? sent.text : null,
  };
};

/** Adds ideas not heard before. Keeps the latest few turns': an idea can outrun the message that starts its turn. */
export const hearIdeas = (heard: readonly HeardIdea[], news: readonly HeardIdea[]): HeardIdea[] => {
  const fresh = news.filter((n) => !heard.some((h) => h.suggestion.id === n.suggestion.id));
  return [...heard, ...fresh].slice(-4 * RULES.suggestionsPerTurn * RULES.teamMax);
};

/** When the server will agree that this phase is over. Null: nothing is running out. */
export const dueAt = (view: PublicView): number | null =>
  view.deadlineAt === null || isOverPhase(view.phase) ? null : view.deadlineAt + endGraceMs(view.phase);

/** Phones ask to move on in seat order, so one request usually does it. Away seats don't hold the others up. */
export const advanceStagger = (view: PublicView, seatId: string): number => {
  const here = view.seats.filter((s) => s.here);
  const at = here.findIndex((s) => s.id === seatId);
  return (at < 0 ? here.length : at) * ADVANCE_STAGGER_MS;
};
