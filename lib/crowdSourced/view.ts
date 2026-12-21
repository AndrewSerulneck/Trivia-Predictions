import { currentClosingBoard, phaseKey, turnKey } from "@/lib/crowdSourced/engine";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { boardAnswers, boardPoints } from "@/lib/crowdSourced/scoring";
import { suggestionsFor } from "@/lib/crowdSourced/suggestions";
import type { SuggestionLog } from "@/lib/crowdSourced/suggestions";
import type {
  Board,
  GameResult,
  GameState,
  GuessKind,
  GuessOutcome,
  JudgedSubmission,
  Phase,
  TeamId,
  TurnResult,
} from "@/lib/crowdSourced/types";

/**
 * The only builder of what a player may see. Three parts: `publicView` is the same for everyone and safe to broadcast;
 * `seatView` is for one player and must only be sent to them; `tvView` is the public view plus what only the bar's TV
 * shows (the round's guesses and the MVP), so phones never carry it. Everything here is copied out field by field; never
 * spread a board, an answer or a submission into a view. Nothing typed is shown until it has been judged, because it
 * may be unsafe, and board and answer ids stay on the server.
 */

export interface ViewAnswer {
  /** 1 = most popular. */
  rank: number;
  /** Null while hidden. */
  shown: { label: string; points: number; by: TeamId | null; /** When it joined the stage: 0 = first. */ order: number } | null;
}

export interface ViewJudged {
  seatId: string;
  team: TeamId;
  /** Null when there's nothing to show: no answer, an unsafe one, or a "no" nobody could check (the screen draws a dash). */
  text: string | null;
  /** The board's wording when it matched. */
  label: string | null;
  points: number;
}

export interface ViewTurnResult extends ViewJudged {
  outcome: TurnResult["outcome"];
  cleared: boolean;
}

export interface PublicView {
  version: number;
  phase: Phase;
  phaseKey: string;
  turnKey: string | null;
  moment: string;
  phaseStartedAt: number;
  deadlineAt: number | null;
  hostSeatId: string | null;
  seats: { id: string; team: TeamId; here: boolean; left: boolean; skipped: boolean }[];
  scores: Record<TeamId, number>;
  boardsFinished: number;
  board: {
    number: number;
    of: number;
    multiplier: number;
    question: string;
    people: number;
    answers: ViewAnswer[];
    pot: number;
    misses: number;
    holder: TeamId | null;
    pair: number;
    openers: Record<TeamId, string>;
    /** Who has answered in the Tip-Off, never what. */
    answered: TeamId[];
    tipOffResult: { judged: ViewJudged[]; winner: TeamId | null } | null;
    activeSeatId: string | null;
    retry: "duplicate" | "unavailable" | null;
    turnResult: ViewTurnResult | null;
    swingResult: ViewTurnResult | null;
    paid: { team: TeamId; points: number } | null;
  } | null;
  closing: {
    number: number;
    of: number;
    tiebreaker: boolean;
    question: string;
    people: number;
    answers: ViewAnswer[];
    answered: string[];
    result: { judged: ViewJudged[]; best: Record<TeamId, { seatId: string; label: string; points: number } | null> } | null;
  } | null;
  result: GameResult | null;
  /** What each side calls itself; null: the game's own name (read it with `teamNameOf`). */
  teamNames: Record<TeamId, string | null>;
  /** The seat that may name each side while this is a lobby. */
  teamNamers: Record<TeamId, string | null>;
  /** The most popular answer anyone found. Only once the game is over. */
  best: { seatId: string; label: string; points: number } | null;
}

/** One guess on a team's rail on the TV. */
export interface ViewGuess {
  seatId: string;
  team: TeamId;
  kind: GuessKind;
  outcome: GuessOutcome;
  /** Null as on `ViewJudged`: a timeout, an unsafe answer, or a "no" nobody could check (the TV draws a dash). */
  text: string | null;
  /** The board's wording, only for an answer already on the stage. */
  label: string | null;
  /** Its share of the crowd, for a hit only. */
  points: number;
}

/** The game's MVP, once it is over: whoever's answers found the most of the crowd. Ties share it (TV plan D7). */
export interface ViewMvp {
  seatIds: string[];
  points: number;
}

export interface TvView extends PublicView {
  /** The guesses of the round being played, in order (TV plan D6). Empty outside a round. */
  log: ViewGuess[];
  mvp: ViewMvp | null;
}

export interface SeatView {
  seatId: string;
  team: TeamId;
  isHost: boolean;
  /** The phase is waiting for this player's answer. */
  canSubmit: boolean;
  suggestionsLeft: number;
  suggestions: { id: string; seatId: string; text: string }[];
  /** What this player sent in the Tip-Off, turn, Swing or Closing Time question now being played. */
  myAnswer: string | null;
}

const labelOf = (board: Board, answerId: string): string => board.answers.find((a) => a.id === answerId)?.label ?? "";

const answersView = (board: Board, shown: ReadonlyMap<string, TeamId | null>): ViewAnswer[] => {
  const points = boardPoints(board);
  const order = [...shown.keys()];
  return boardAnswers(board).map((answer, i) => ({
    rank: i + 1,
    shown: shown.has(answer.id)
      ? { label: answer.label, points: points[answer.id], by: shown.get(answer.id) ?? null, order: order.indexOf(answer.id) }
      : null,
  }));
};

/** The order hidden answers come out in when a question is over. */
const leastFirst = (board: Board): Board["answers"] => [...boardAnswers(board)].reverse();

/**
 * Typed text other phones may see: never an unsafe answer, nor a "no" no AI read (CR1.3, F8). A match is the board's
 * own answer, so it is shown.
 */
const shownText = (text: string | null, answer: { unsafe?: boolean; unchecked?: boolean; answerId: string | null }): string | null =>
  answer.unsafe || (answer.unchecked && !answer.answerId) ? null : text;

const judgedView = (board: Board, judged: JudgedSubmission): ViewJudged => ({
  seatId: judged.seatId,
  team: judged.team,
  text: shownText(judged.text, judged),
  label: judged.answerId ? labelOf(board, judged.answerId) : null,
  points: judged.answerId ? boardPoints(board)[judged.answerId] : 0,
});

const turnResultView = (board: Board, result: TurnResult): ViewTurnResult => ({
  seatId: result.seatId,
  team: result.team,
  text: shownText(result.text, result),
  label: result.answerId ? labelOf(board, result.answerId) : null,
  points: result.answerId ? boardPoints(board)[result.answerId] : 0,
  outcome: result.outcome,
  cleared: result.cleared,
});

const boardView = (state: GameState): PublicView["board"] => {
  const b = state.board;
  const content = b ? state.boards[b.index] : undefined;
  if (!b || !content) return null;
  const shown = new Map<string, TeamId | null>(b.revealed.map((r) => [r.answerId, r.team]));
  if (state.phase === "board_reveal" || state.phase === "halftime") {
    for (const answer of leastFirst(content)) if (!shown.has(answer.id)) shown.set(answer.id, null);
  }
  const turn = b.swing ?? b.turn;
  return {
    number: b.index + 1,
    of: RULES.boardsPerGame,
    multiplier: b.multiplier,
    question: content.question,
    people: content.people,
    answers: answersView(content, shown),
    pot: b.pot,
    misses: b.misses,
    holder: b.holder,
    pair: b.pair + 1,
    openers: { regulars: b.openers.regulars, walk_ins: b.openers.walk_ins },
    answered: b.tipOff.map((x) => x.team),
    tipOffResult: b.tipOffResult
      ? { judged: b.tipOffResult.judged.map((j) => judgedView(content, j)), winner: b.tipOffResult.winner }
      : null,
    activeSeatId: turn?.seatId ?? null,
    retry: turn?.retry ?? null,
    turnResult: b.turnResult ? turnResultView(content, b.turnResult) : null,
    swingResult: b.swingResult ? turnResultView(content, b.swingResult) : null,
    paid: b.paid ? { team: b.paid.team, points: b.paid.points } : null,
  };
};

const closingView = (state: GameState): PublicView["closing"] => {
  const c = state.closing;
  if (!c) return null;
  const content = currentClosingBoard(state);
  const shown = new Map<string, TeamId | null>();
  if (c.result) for (const answer of leastFirst(content)) shown.set(answer.id, null);
  const best = (team: TeamId): { seatId: string; label: string; points: number } | null => {
    const top = c.result?.best[team];
    const by = top ? c.submissions.find((x) => x.id === top.submissionId) : undefined;
    return top && by ? { seatId: by.seatId, label: labelOf(content, top.answerId), points: top.points } : null;
  };
  return {
    number: c.index + 1,
    of: Math.max(RULES.closingQuestions, c.index + 1),
    tiebreaker: c.index >= RULES.closingQuestions,
    question: content.question,
    people: content.people,
    answers: answersView(content, shown),
    answered: c.submissions.map((x) => x.seatId),
    result: c.result
      ? {
          judged: c.result.judged.map((j) => judgedView(content, j)),
          best: { regulars: best("regulars"), walk_ins: best("walk_ins") },
        }
      : null,
  };
};

const bestView = (state: GameState): PublicView["best"] => {
  const found = state.phase === "complete" ? state.bestAnswer : null;
  const board = found && [...state.boards, ...state.closingBoards].find((b) => b.id === found.boardId);
  return found && board ? { seatId: found.seatId, label: labelOf(board, found.answerId), points: found.points } : null;
};

export const publicView = (state: GameState): PublicView => ({
  version: state.version,
  phase: state.phase,
  phaseKey: phaseKey(state),
  turnKey: turnKey(state),
  moment: state.moment,
  phaseStartedAt: state.phaseStartedAt,
  deadlineAt: state.deadlineAt,
  hostSeatId: state.hostSeatId,
  seats: state.seats.map((seat) => ({
    id: seat.id,
    team: seat.team,
    here: !seat.left && !seat.away,
    left: seat.left,
    skipped: seat.timeouts >= RULES.skipAfterTimeouts,
  })),
  scores: { regulars: state.scores.regulars, walk_ins: state.scores.walk_ins },
  boardsFinished: state.boardsFinished,
  board: boardView(state),
  closing: closingView(state),
  result: state.result ? { reason: state.result.reason, winners: [...state.result.winners] } : null,
  best: bestView(state),
  teamNames: { regulars: state.teamNames?.regulars ?? null, walk_ins: state.teamNames?.walk_ins ?? null },
  teamNamers: { regulars: state.teamNamers?.regulars ?? null, walk_ins: state.teamNamers?.walk_ins ?? null },
});

/** Answers on the stage now: found ones, and every one once the round is over. */
const onStage = (state: GameState): ReadonlySet<string> => {
  const b = state.board;
  const content = b ? state.boards[b.index] : undefined;
  if (!b || !content) return new Set();
  if (state.phase === "board_reveal" || state.phase === "halftime") return new Set(boardAnswers(content).map((a) => a.id));
  return new Set(b.revealed.map((r) => r.answerId));
};

const logView = (state: GameState): ViewGuess[] => {
  const b = state.board;
  const content = b ? state.boards[b.index] : undefined;
  if (!b || !content) return [];
  const shown = onStage(state);
  return (b.log ?? []).map((entry) => {
    const label = entry.answerId && shown.has(entry.answerId) ? labelOf(content, entry.answerId) : null;
    return {
      seatId: entry.seatId,
      team: entry.team,
      kind: entry.kind,
      outcome: entry.outcome,
      text: shownText(entry.text, entry),
      label,
      points: label !== null && entry.outcome === "hit" && entry.answerId ? boardPoints(content)[entry.answerId] : 0,
    };
  });
};

/** D7: a shout-out, worked out from each seat's `found`; never stored, never paid. */
export const mvpOf = (state: GameState): ViewMvp | null => {
  if (state.phase !== "complete") return null;
  const points = Math.max(0, ...state.seats.map((seat) => seat.found ?? 0));
  if (points <= 0) return null;
  return { seatIds: state.seats.filter((seat) => (seat.found ?? 0) === points).map((seat) => seat.id), points };
};

/** What the bar's TV shows. Built here, like the other views, so `view.ts` stays the one gate on hidden answers. */
export const tvView = (state: GameState): TvView => ({ ...publicView(state), log: logView(state), mvp: mvpOf(state) });

const myText = (state: GameState, seatId: string): string | null => {
  const pending = state.judging?.submissions ?? [];
  const open = state.phase === "tip_off" ? state.board?.tipOff : state.phase === "closing" ? state.closing?.submissions : [];
  return [...pending, ...(open ?? [])].find((x) => x.seatId === seatId)?.text ?? null;
};

export const seatView = (state: GameState, seatId: string, log: SuggestionLog): SeatView | null => {
  const seat = state.seats.find((s) => s.id === seatId);
  if (!seat) return null;
  const myAnswer = myText(state, seatId);
  const turn = state.phase === "turn" ? state.board?.turn : state.phase === "swing" ? state.board?.swing : null;
  const asked =
    state.phase === "closing" ||
    (state.phase === "tip_off" && state.board?.openers[seat.team] === seatId) ||
    turn?.seatId === seatId;
  const suggestions = suggestionsFor(state, log, seatId);
  const upTeam = turn ? state.seats.find((s) => s.id === turn.seatId)?.team : undefined;
  return {
    seatId,
    team: seat.team,
    isHost: state.hostSeatId === seatId,
    canSubmit: !seat.left && asked && myAnswer === null,
    suggestionsLeft:
      turn && upTeam === seat.team && turn.seatId !== seatId && !seat.left
        ? Math.max(0, RULES.suggestionsPerTurn - suggestions.filter((s) => s.seatId === seatId).length)
        : 0,
    suggestions: suggestions.map((s) => ({ id: s.id, seatId: s.seatId, text: s.text })),
    myAnswer,
  };
};
