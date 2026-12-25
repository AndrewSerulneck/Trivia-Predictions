import { CROWD_SOURCED_RULES as RULES, endGraceMs } from "@/lib/crowdSourced/rules";
import { seededRandom } from "@/lib/crowdSourced/random";
import { answerPeople, boardAnswers, boardPoints, isPlayableBoard, potPoints } from "@/lib/crowdSourced/scoring";
import { sameTeamName, shapeTeamName, teamLabel } from "@/lib/crowdSourced/teamName";
import { TEAM_IDS } from "@/lib/crowdSourced/types";
import type {
  AskPhase,
  Board,
  BoardPlay,
  Effect,
  GameEvent,
  GameState,
  GuessEntry,
  GuessKind,
  GuessOutcome,
  JudgedSubmission,
  Judging,
  Phase,
  ReduceResult,
  RejectReason,
  Seat,
  Submission,
  TeamId,
  TurnOutcome,
  TurnState,
  Verdict,
} from "@/lib/crowdSourced/types";

/**
 * The whole game, as one pure function: `reduce(state, event, nowMs) → { state, effects }`. No I/O, no clock and no
 * randomness (the seed is set when the game is created). The input state is never changed. An event that doesn't apply
 * returns the same state object with a reason; nothing here throws on a bad event.
 */

const INPUT_PHASES: readonly Phase[] = ["tip_off", "turn", "swing", "closing"];

export const otherTeam = (team: TeamId): TeamId => (team === "regulars" ? "walk_ins" : "regulars");

export const isOver = (state: GameState): boolean => state.phase === "complete" || state.phase === "abandoned";

/** Names one visit to one phase. A phone sends it back with its answer, so a late answer can't land on the next turn. */
export const phaseKey = (state: GameState): string => `${state.phase}:${state.step}`;

/** Names one player's turn. Unlike `phaseKey` it survives a retry, so their teammates' ideas do too. */
export const turnKey = (state: GameState): string | null => {
  if (state.phase === "turn") return state.board?.turn?.id ?? null;
  if (state.phase === "swing") return state.board?.swing?.id ?? null;
  return null;
};

export const cleanAnswerText = (text: unknown): string =>
  typeof text === "string"
    ? [...text.replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim()].slice(0, RULES.answerMaxChars).join("").trim()
    : "";

const NOBODY: Record<TeamId, null> = { regulars: null, walk_ins: null };

export const createGame = (input: { seed: number; nowMs: number }): GameState => ({
  schema: 1,
  version: 1,
  seed: input.seed,
  phase: "lobby",
  step: 0,
  phaseStartedAt: input.nowMs,
  deadlineAt: null,
  moment: "lobby",
  hostSeatId: null,
  seats: [],
  scores: { regulars: 0, walk_ins: 0 },
  boards: [],
  closingBoards: [],
  board: null,
  closing: null,
  judging: null,
  lastHolder: null,
  boardsFinished: 0,
  bestAnswer: null,
  bestRound: { regulars: 0, walk_ins: 0 },
  closingPoints: { regulars: 0, walk_ins: 0 },
  result: null,
  teamNames: { ...NOBODY },
  teamNamers: { ...NOBODY },
});

// ---------------------------------------------------------------------------------------------------------------------
// Draft plumbing. Boards are never edited after Start, so they're shared; everything else is copied before a change.

interface Draft {
  state: GameState;
  /** As it was before this event. */
  before: GameState;
  effects: Effect[];
  nowMs: number;
  changed: boolean;
}

const copyBoard = (board: BoardPlay): BoardPlay => ({
  ...board,
  revealed: [...board.revealed],
  openers: { ...board.openers },
  tipOff: [...board.tipOff],
  turn: board.turn ? { ...board.turn } : null,
  swing: board.swing ? { ...board.swing } : null,
});

const draftOf = (state: GameState, nowMs: number): Draft => ({
  state: {
    ...state,
    seats: state.seats.map((seat) => ({ ...seat })),
    scores: { ...state.scores },
    bestRound: { ...state.bestRound },
    closingPoints: { ...(state.closingPoints ?? { regulars: 0, walk_ins: 0 }) },
    teamNames: { ...(state.teamNames ?? NOBODY) },
    teamNamers: { ...(state.teamNamers ?? NOBODY) },
    board: state.board ? copyBoard(state.board) : null,
    closing: state.closing ? { ...state.closing, submissions: [...state.closing.submissions] } : null,
  },
  before: state,
  effects: [],
  nowMs,
  changed: false,
});

const enter = (d: Draft, phase: Phase, durationMs: number | null, moment: string): void => {
  const s = d.state;
  s.phase = phase;
  s.step += 1;
  s.phaseStartedAt = d.nowMs;
  s.deadlineAt = durationMs === null ? null : d.nowMs + durationMs;
  s.moment = moment;
  d.changed = true;
  d.effects.push({ type: "moment", key: moment });
};

const need = <T>(value: T | null | undefined): T => {
  if (value === null || value === undefined) throw new Error("crowd-sourced: state is inconsistent");
  return value;
};

// ---------------------------------------------------------------------------------------------------------------------
// Seats

const seatOf = (state: GameState, seatId: string): Seat | undefined => state.seats.find((s) => s.id === seatId);

export const teamSeats = (state: GameState, team: TeamId): Seat[] => state.seats.filter((s) => s.team === team);

const isHere = (seat: Seat): boolean => !seat.left && !seat.away;

const isUp = (seat: Seat): boolean => isHere(seat) && seat.timeouts < RULES.skipAfterTimeouts;

/**
 * The next player in order, starting at `from`. Skips anyone away, then anyone who keeps timing out. If that leaves
 * nobody it relaxes one rule at a time, so there is always a name and the clock, not a crash, moves the game on.
 */
const nextSeat = (state: GameState, team: TeamId, from: number): Seat => {
  const seats = teamSeats(state, team);
  const order = seats.map((_, i) => seats[(from + i) % seats.length]);
  return need(order.find(isUp) ?? order.find(isHere) ?? order.find((s) => !s.left) ?? order[0]);
};

const seatIndex = (state: GameState, seatId: string): number => {
  const seat = need(seatOf(state, seatId));
  return teamSeats(state, seat.team).findIndex((s) => s.id === seatId);
};

const seatAfter = (state: GameState, seatId: string): Seat =>
  nextSeat(state, need(seatOf(state, seatId)).team, seatIndex(state, seatId) + 1);

/** The seat a suggestion may come from: a present teammate of whoever is up, not the player themself. */
export const availableToSuggest = (state: GameState, seatId: string): Seat | null => {
  const turn = state.phase === "turn" ? state.board?.turn : state.phase === "swing" ? state.board?.swing : null;
  const seat = seatOf(state, seatId);
  const up = turn ? seatOf(state, turn.seatId) : undefined;
  if (!seat || !up || seat.left || seat.id === up.id || seat.team !== up.team) return null;
  return seat;
};

/** How long ago the phase should have ended. Never in a lobby, which has no clock. */
const overdueMs = (s: GameState, nowMs: number): number => (s.deadlineAt === null ? 0 : nowMs - s.deadlineAt);

const heardAt = (seen: Record<string, number> | undefined, seatId: string): number | null => {
  const at = seen && Object.prototype.hasOwnProperty.call(seen, seatId) ? seen[seatId] : undefined;
  return typeof at === "number" && Number.isFinite(at) ? at : null;
};

/**
 * Nobody was there to move the game on, and now somebody is. Whoever else was cut off gets a moment to come back, so
 * the first phone to return doesn't find itself the only one playing. With nobody back, nobody gets anything. One who
 * left on purpose stays gone. It can't be had twice for one gap: the phone that came back moves the game on.
 */
const welcomeBack = (d: Draft, seen: Record<string, number> | undefined): void => {
  if (overdueMs(d.state, d.nowMs) - endGraceMs(d.state.phase) <= RULES.unattendedAfterMs) return;
  const isRecent = (at: number | null): boolean => at !== null && d.nowMs - at <= RULES.awayAfterMs;
  const seats = d.state.seats.filter((seat) => !seat.left);
  if (!seats.some((seat) => isRecent(heardAt(seen, seat.id)))) return;
  for (const seat of seats) {
    seat.lastSeenAt = Math.max(seat.lastSeenAt, d.nowMs - RULES.awayAfterMs + RULES.returnGraceMs);
  }
};

const refreshPresence = (d: Draft, seen: Record<string, number> | undefined): void => {
  for (const seat of d.state.seats) {
    const at = heardAt(seen, seat.id);
    // A heartbeat from the future or from before a later one changes nothing. Alone, it isn't worth a commit.
    if (at !== null && !seat.left) {
      seat.lastSeenAt = Math.max(seat.lastSeenAt, Math.min(at, d.nowMs));
    }
    const away = seat.left || d.nowMs - seat.lastSeenAt > RULES.awayAfterMs;
    if (away !== seat.away) {
      seat.away = away;
      d.changed = true;
    }
  }
};

const touch = (d: Draft, seat: Seat): void => {
  seat.lastSeenAt = Math.max(seat.lastSeenAt, d.nowMs);
  seat.away = seat.left;
};

const teamIsGone = (d: Draft, team: TeamId, afterMs: number): boolean => {
  const seats = teamSeats(d.state, team);
  return seats.every((s) => !isHere(s)) && d.nowMs - Math.max(...seats.map((s) => s.lastSeenAt)) >= afterMs;
};

/** An earlier event already found every seat of this team away (or left), and saved that. */
const wasSeenMissing = (d: Draft, team: TeamId): boolean => teamSeats(d.before, team).every((s) => s.left || s.away);

/**
 * Ends the game if a team (or everyone) has gone. Returns true when it did. One team loses only when it was already seen
 * missing: the first event that finds it gone just marks its seats away, which is saved and sent to every phone, so a
 * phone that is really there (cut off with everyone else, say) answers before the next event can end the game.
 */
const endIfDeserted = (d: Draft): boolean => {
  const s = d.state;
  if (isOver(s) || s.seats.length === 0) return false;
  if (s.phase === "lobby") {
    const gone = s.seats.every((seat) => d.nowMs - seat.lastSeenAt >= RULES.staleLobbyAfterMs);
    if (gone) enter(d, "abandoned", null, "abandoned");
    return gone;
  }
  const gone = TEAM_IDS.filter((team) => teamIsGone(d, team, RULES.forfeitAfterMs));
  if (gone.length === 0 || (gone.length === 1 && !wasSeenMissing(d, gone[0]))) return false;
  s.judging = null;
  if (gone.length === 2) {
    enter(d, "abandoned", null, "abandoned");
  } else {
    s.result = { reason: "forfeit", winners: [otherTeam(gone[0])] };
    enter(d, "complete", null, "complete");
  }
  return true;
};

// ---------------------------------------------------------------------------------------------------------------------
// Boards

const currentBoard = (state: GameState): Board => need(state.boards[need(state.board).index]);

export const currentClosingBoard = (state: GameState): Board => need(state.closingBoards[need(state.closing).index]);

const openersFor = (state: GameState, boardIndex: number, pair: number): Record<TeamId, string> => ({
  regulars: nextSeat(state, "regulars", boardIndex + pair).id,
  walk_ins: nextSeat(state, "walk_ins", boardIndex + pair).id,
});

const startBoard = (d: Draft, index: number): void => {
  const s = d.state;
  s.board = {
    index,
    boardId: need(s.boards[index]).id,
    multiplier: RULES.boardMultipliers[index],
    revealed: [],
    pot: 0,
    misses: 0,
    holder: null,
    pair: 0,
    openers: openersFor(s, index, 0),
    tipOff: [],
    tipOffResult: null,
    turn: null,
    turnResult: null,
    swing: null,
    swingResult: null,
    paid: null,
    log: [],
  };
  enter(d, "board_intro", RULES.ms.boardIntro, `board:${index + 1}:intro`);
};

const startTipOff = (d: Draft, pair: number): void => {
  const b = need(d.state.board);
  b.pair = pair;
  b.openers = openersFor(d.state, b.index, pair);
  b.tipOff = [];
  b.tipOffResult = null;
  enter(d, "tip_off", RULES.ms.tipOff, `board:${b.index + 1}:tip_off:${pair + 1}`);
};

const newTurn = (d: Draft, seat: Seat): TurnState => ({
  id: `t${d.state.step + 1}`,
  seatId: seat.id,
  duplicates: 0,
  freeRetryUsed: false,
  retry: null,
});

const startTurn = (d: Draft, seat: Seat): void => {
  const b = need(d.state.board);
  b.turn = newTurn(d, seat);
  b.turnResult = null;
  enter(d, "turn", RULES.ms.turn, `board:${b.index + 1}:turn:${d.state.step + 1}`);
};

const startSwing = (d: Draft): void => {
  const b = need(d.state.board);
  const team = otherTeam(need(b.holder));
  b.turn = null;
  b.swing = newTurn(d, nextSeat(d.state, team, b.index + b.pair + 1));
  enter(d, "swing", RULES.ms.swing, `board:${b.index + 1}:swing`);
};

const noteFound = (d: Draft, board: Board, answerId: string, seatId: string): void => {
  const points = boardPoints(board)[answerId];
  if (points > (d.state.bestAnswer?.points ?? 0)) d.state.bestAnswer = { boardId: board.id, answerId, seatId, points };
};

/** Counts toward the game's MVP only (TV plan D7): pays nothing. */
const creditFound = (d: Draft, seatId: string, points: number): void => {
  const seat = seatOf(d.state, seatId);
  if (seat) seat.found = (seat.found ?? 0) + points;
};

/** The round's guesses for the TV (TV plan D6). Replaced, never pushed to, so a draft never edits the state it came from. */
const logGuess = (
  d: Draft,
  kind: GuessKind,
  outcome: GuessOutcome,
  by: Pick<Submission, "seatId" | "team">,
  judged: Pick<JudgedSubmission, "text" | "answerId" | "unsafe" | "unchecked"> | null,
): void => {
  const b = need(d.state.board);
  const entry: GuessEntry = {
    seatId: by.seatId,
    team: by.team,
    kind,
    outcome,
    text: judged && !judged.unsafe ? judged.text : null,
    ...(judged?.unsafe ? { unsafe: true } : {}),
    ...(judged?.unchecked ? { unchecked: true } : {}),
    answerId: judged?.answerId ?? null,
  };
  b.log = [...(b.log ?? []), entry];
};

const reveal = (d: Draft, answerId: string, seat: Pick<Seat, "id" | "team">): void => {
  const b = need(d.state.board);
  b.revealed.push({ answerId, team: seat.team, seatId: seat.id });
  b.pot = potPoints(currentBoard(d.state), b.revealed.map((r) => r.answerId));
  noteFound(d, currentBoard(d.state), answerId, seat.id);
  creditFound(d, seat.id, boardPoints(currentBoard(d.state))[answerId]);
  d.effects.push({ type: "moment", key: `board:${b.index + 1}:answer:${b.revealed.length}` });
};

/** The only place a pot is paid. A board pays once. */
const payPot = (d: Draft, team: TeamId): void => {
  const b = need(d.state.board);
  if (b.paid) return;
  const points = b.pot * b.multiplier;
  b.paid = { team, points };
  d.state.scores[team] += points;
  d.state.bestRound[team] = Math.max(d.state.bestRound[team], points);
  d.state.boardsFinished += 1;
};

/** Nobody hit in either Tip-Off pair: the trailing team; if level, whoever didn't hold the last board; if first, a coin. */
const holderWithoutHit = (state: GameState): TeamId => {
  const { regulars, walk_ins: walkIns } = state.scores;
  if (regulars !== walkIns) return regulars < walkIns ? "regulars" : "walk_ins";
  if (state.lastHolder) return otherTeam(state.lastHolder);
  return seededRandom(state.seed)() < 0.5 ? "regulars" : "walk_ins";
};

const afterTipOffReveal = (d: Draft): void => {
  const s = d.state;
  const b = need(s.board);
  const winner = b.tipOffResult?.winner ?? null;
  if (!winner && b.pair + 1 < RULES.tipOffPairs) {
    startTipOff(d, b.pair + 1);
    return;
  }
  b.holder = winner ?? holderWithoutHit(s);
  s.lastHolder = b.holder;
  startTurn(d, seatAfter(s, b.openers[b.holder]));
};

/** Three misses with the pot unpaid: the other team gets a Steal. */
const stealIsNext = (b: BoardPlay): boolean => !b.paid && b.misses >= RULES.missesPerBoard;

const afterTurnResult = (d: Draft): void => {
  const b = need(d.state.board);
  const result = need(b.turnResult);
  if (b.paid) startBoardReveal(d);
  else if (stealIsNext(b)) startSwing(d);
  else startTurn(d, seatAfter(d.state, result.seatId));
};

const startBoardReveal = (d: Draft): void => {
  const b = need(d.state.board);
  b.turn = null;
  b.swing = null;
  enter(d, "board_reveal", RULES.ms.boardReveal, `board:${b.index + 1}:reveal`);
};

const afterBoardReveal = (d: Draft): void => {
  const done = need(d.state.board).index + 1;
  if (done >= RULES.boardsPerGame) startClosing(d, 0);
  else if (done === RULES.halftimeAfterBoard) enter(d, "halftime", RULES.ms.halftime, "halftime");
  else startBoard(d, done);
};

const finishTurn = (
  d: Draft,
  seat: Seat,
  outcome: TurnOutcome,
  judged: Pick<JudgedSubmission, "text" | "answerId" | "unsafe" | "unchecked"> | null,
): void => {
  const b = need(d.state.board);
  // Answering already reset the count, in `submit`.
  if (outcome === "timeout") seat.timeouts += 1;
  const answerId = outcome === "hit" ? need(judged).answerId : null;
  if (answerId) reveal(d, answerId, seat);
  logGuess(d, b.swing ? "swing" : "turn", outcome, { seatId: seat.id, team: seat.team }, judged && { ...judged, answerId });
  const result = {
    seatId: seat.id,
    team: seat.team,
    outcome,
    text: judged && !judged.unsafe ? judged.text : null,
    ...(judged?.unchecked ? { unchecked: true } : {}),
    answerId,
    cleared: b.revealed.length === boardAnswers(currentBoard(d.state)).length,
  };

  if (b.swing) {
    b.swingResult = result;
    payPot(d, outcome === "hit" ? seat.team : need(b.holder));
    enter(d, "swing_result", RULES.ms.swingResult, `board:${b.index + 1}:swing_result`);
    return;
  }
  b.turnResult = result;
  if (outcome !== "hit") {
    b.misses += 1;
    d.effects.push({ type: "moment", key: `board:${b.index + 1}:miss:${b.misses}` });
  } else if (result.cleared) {
    payPot(d, seat.team);
  }
  enter(d, "turn_result", stealIsNext(b) ? RULES.ms.thirdMiss : RULES.ms.turnResult, `board:${b.index + 1}:turn_result:${d.state.step + 1}`);
};

// ---------------------------------------------------------------------------------------------------------------------
// Closing Time

const startClosing = (d: Draft, index: number): void => {
  d.state.board = null;
  d.state.closing = { index, boardId: need(d.state.closingBoards[index]).id, submissions: [], result: null };
  enter(d, "closing_intro", index === 0 ? RULES.ms.closingFirstIntro : RULES.ms.closingIntro, `closing:${index + 1}:intro`);
};

const afterClosingReveal = (d: Draft): void => {
  const s = d.state;
  const next = need(s.closing).index + 1;
  const level = s.scores.regulars === s.scores.walk_ins;
  if (next < RULES.closingQuestions) return startClosing(d, next);
  if (level && next === RULES.closingQuestions && next < s.closingBoards.length) return startClosing(d, next);
  s.result = {
    reason: "played",
    winners: level ? [...TEAM_IDS] : [s.scores.regulars > s.scores.walk_ins ? "regulars" : "walk_ins"],
  };
  enter(d, "complete", null, "complete");
};

const finishClosing = (d: Draft, judged: JudgedSubmission[]): void => {
  const s = d.state;
  const c = need(s.closing);
  const points = boardPoints(currentClosingBoard(s));
  const best: Record<TeamId, { submissionId: string; answerId: string; points: number } | null> = {
    regulars: null,
    walk_ins: null,
  };
  for (const answer of judged) {
    if (!answer.answerId) continue;
    noteFound(d, currentClosingBoard(s), answer.answerId, answer.seatId);
    const worth = points[answer.answerId] * RULES.closingMultiplier;
    const top = best[answer.team];
    if (!top || worth > top.points) best[answer.team] = { submissionId: answer.id, answerId: answer.answerId, points: worth };
  }
  for (const team of TEAM_IDS) {
    const top = best[team];
    s.scores[team] += top?.points ?? 0;
    s.closingPoints[team] += top?.points ?? 0;
    const by = top && judged.find((j) => j.id === top.submissionId);
    if (top && by) creditFound(d, by.seatId, points[top.answerId]);
  }
  c.result = { judged, best };
  enter(d, "closing_reveal", RULES.ms.closingReveal, `closing:${c.index + 1}:reveal`);
};

// ---------------------------------------------------------------------------------------------------------------------
// Answers and judging

const askJudge = (d: Draft, from: AskPhase, boardId: string, submissions: Submission[]): void => {
  const s = d.state;
  // Of use only to a retry, which has one answer.
  const clockLeftMs = Math.max(0, need(s.deadlineAt) - submissions[0].receivedAt);
  const judging: Judging = { id: `j${s.step + 1}`, from, boardId, submissions: [...submissions], clockLeftMs };
  s.judging = judging;
  enter(d, "judging", RULES.ms.judging, `judging:${judging.id}`);
  d.effects.push({ type: "judge", judging });
};

const finishTipOff = (d: Draft, judged: JudgedSubmission[]): void => {
  const s = d.state;
  const b = need(s.board);
  const content = currentBoard(s);
  // Level on popularity goes to whichever reached the server first, even if it was saved second.
  const hits = judged
    .filter((j) => j.answerId)
    .sort((a, z) => answerPeople(content, need(z.answerId)) - answerPeople(content, need(a.answerId)) || a.receivedAt - z.receivedAt);
  for (const team of TEAM_IDS) {
    const seat = need(seatOf(s, b.openers[team]));
    if (!judged.some((j) => j.team === team)) seat.timeouts += 1;
  }
  const winner = hits[0]?.team ?? null;
  for (const hit of hits) {
    const answerId = need(hit.answerId);
    if (!b.revealed.some((r) => r.answerId === answerId)) reveal(d, answerId, { id: hit.seatId, team: hit.team });
  }
  for (const j of judged) logGuess(d, "tip_off", j.answerId ? "hit" : "miss", j, j);
  for (const team of TEAM_IDS) {
    if (!judged.some((j) => j.team === team)) logGuess(d, "tip_off", "timeout", { seatId: b.openers[team], team }, null);
  }
  b.tipOffResult = { judged, winner };
  enter(d, "tip_off_reveal", RULES.ms.tipOffReveal, `board:${b.index + 1}:tip_off_reveal:${b.pair + 1}`);
};

const closeTipOff = (d: Draft): void => {
  const b = need(d.state.board);
  if (b.tipOff.length === 0) finishTipOff(d, []);
  else askJudge(d, "tip_off", b.boardId, b.tipOff);
};

const closeClosing = (d: Draft): void => {
  const c = need(d.state.closing);
  if (c.submissions.length === 0) finishClosing(d, []);
  else askJudge(d, "closing", c.boardId, c.submissions);
};

/** Nobody left to wait for: both openers answered, or everyone present did. */
const closeIfAllIn = (d: Draft): void => {
  const s = d.state;
  if (s.phase === "tip_off") {
    const { openers, tipOff } = need(s.board);
    if (TEAM_IDS.every((team) => tipOff.some((x) => x.seatId === openers[team]))) closeTipOff(d);
  } else if (s.phase === "closing") {
    const waiting = s.seats.some((seat) => isHere(seat) && !need(s.closing).submissions.some((x) => x.seatId === seat.id));
    if (!waiting && need(s.closing).submissions.length > 0) closeClosing(d);
  }
};

/** The host passes on when they go. When the player who is up goes, a teammate takes over on the same clock, so leaving never buys time. */
const handOff = (d: Draft): void => {
  const s = d.state;
  if (s.phase === "lobby") {
    const host = s.hostSeatId === null ? undefined : seatOf(s, s.hostSeatId);
    const next = host && !isHere(host) ? s.seats.find(isHere) : undefined;
    if (next) {
      s.hostSeatId = next.id;
      d.changed = true;
    }
    return;
  }
  const b = s.board;
  if (!b) return;
  const substitute = (seatId: string): Seat | null => {
    const seat = need(seatOf(s, seatId));
    if (isHere(seat)) return null;
    const next = seatAfter(s, seatId);
    return isHere(next) ? next : null;
  };
  if (s.phase === "tip_off") {
    for (const team of TEAM_IDS) {
      if (b.tipOff.some((x) => x.team === team)) continue;
      const next = substitute(b.openers[team]);
      if (next) {
        b.openers[team] = next.id;
        d.changed = true;
      }
    }
    return;
  }
  const turn = s.phase === "turn" ? b.turn : s.phase === "swing" ? b.swing : null;
  const next = turn ? substitute(turn.seatId) : null;
  if (!turn || !next) return;
  // The retries already used carry over, for the same reason.
  const taken: TurnState = { ...turn, id: `t${s.step + 1}`, seatId: next.id };
  if (s.phase === "turn") b.turn = taken;
  else b.swing = taken;
  // Same phase, new player: a new key so the leaver's late answer can't count. The clock doesn't move.
  s.step += 1;
  d.changed = true;
};

/** An answer's own verdict, never one inherited from `Object.prototype` ("constructor", "__proto__"; CR1.3, F7). */
const verdictOf = (verdicts: Record<string, Verdict>, id: string): Verdict | undefined =>
  Object.hasOwn(verdicts, id) ? verdicts[id] : undefined;

const judge = (judging: Judging, board: Board, verdicts: Record<string, Verdict>): JudgedSubmission[] => {
  const onBoard = new Set(boardAnswers(board).map((a) => a.id));
  return judging.submissions.map((submission) => {
    const verdict = verdictOf(verdicts, submission.id);
    const hit = verdict?.kind === "match" && onBoard.has(verdict.answerId);
    const judged: JudgedSubmission = { ...submission, answerId: hit ? verdict.answerId : null, unsafe: verdict?.kind === "unsafe" };
    // Only local matching said no, so no AI read it for crude words: its text goes to nobody else (CR1.3, F8).
    if (verdict?.kind === "none" && verdict.degraded) judged.unchecked = true;
    return judged;
  });
};

const retry = (d: Draft, judging: Judging, turn: TurnState, why: "duplicate" | "unavailable"): void => {
  const b = need(d.state.board);
  turn.retry = why;
  if (why === "duplicate") turn.duplicates += 1;
  else turn.freeRetryUsed = true;
  const clock = why === "duplicate" ? judging.clockLeftMs : Math.max(judging.clockLeftMs, RULES.freeRetryMinMs);
  const phase = b.swing ? "swing" : "turn";
  enter(d, phase, clock, `board:${b.index + 1}:retry:${d.state.step + 1}`);
  handOff(d);
};

const settle = (d: Draft, verdicts: Record<string, Verdict>): void => {
  const s = d.state;
  const judging = need(s.judging);
  s.judging = null;
  if (judging.from === "closing") return finishClosing(d, judge(judging, currentClosingBoard(s), verdicts));
  const b = need(s.board);
  const judged = judge(judging, currentBoard(s), verdicts);
  if (judging.from === "tip_off") return finishTipOff(d, judged);

  const turn = need(b.swing ?? b.turn);
  const [answer] = judged;
  const verdict = verdictOf(verdicts, answer.id);
  if (answer.answerId && b.revealed.some((r) => r.answerId === answer.answerId)) {
    if (turn.duplicates < RULES.duplicateRetries) {
      logGuess(d, b.swing ? "swing" : "turn", "repeat", answer, answer);
      return retry(d, judging, turn, "duplicate");
    }
    return finishTurn(d, need(seatOf(s, turn.seatId)), "miss", { ...answer, answerId: null });
  }
  if (!answer.answerId && verdict?.kind === "none" && verdict.degraded && !turn.freeRetryUsed) {
    return retry(d, judging, turn, "unavailable");
  }
  finishTurn(d, need(seatOf(s, turn.seatId)), answer.answerId ? "hit" : "miss", answer);
};

// ---------------------------------------------------------------------------------------------------------------------
// Events. Each returns a reason if it doesn't apply, before it changes anything.

type Handler<K extends GameEvent["type"]> = (d: Draft, event: Extract<GameEvent, { type: K }>) => RejectReason | null;

const isTeam = (value: unknown): value is TeamId => TEAM_IDS.some((team) => team === value);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const validVerdict = (value: unknown): value is Verdict =>
  isRecord(value) &&
  (value.kind === "none" || value.kind === "unsafe" || (value.kind === "match" && typeof value.answerId === "string"));

/**
 * Who may name each side, after the lobby's seats change. A side already named keeps its namer, gone or not, so nobody
 * else can change it; one never named passes to whoever has been on it longest (D145).
 */
const settleNamers = (s: GameState): void => {
  for (const team of TEAM_IDS) {
    const seats = teamSeats(s, team);
    if (s.teamNames[team] !== null || seats.some((seat) => seat.id === s.teamNamers[team])) continue;
    s.teamNamers[team] = seats[0]?.id ?? null;
  }
};

const join: Handler<"join"> = (d, event) => {
  const s = d.state;
  if (typeof event.seatId !== "string" || !event.seatId || !isTeam(event.team)) return "bad_event";
  const existing = seatOf(s, event.seatId);
  if (existing) {
    // Coming back, always to the same seat and team. Asked of the state before this event: the request that brings a
    // player back is also a heartbeat, so by now they no longer look away.
    const back = existing.left || seatOf(d.before, existing.id)?.away;
    if (!back) return "no_change";
    existing.left = false;
    existing.timeouts = 0;
    touch(d, existing);
    d.changed = true;
    return null;
  }
  if (s.phase !== "lobby") return "started";
  if (teamSeats(s, event.team).length >= RULES.teamMax) return "full";
  s.seats.push({ id: event.seatId, team: event.team, lastSeenAt: d.nowMs, left: false, away: false, timeouts: 0, answers: 0 });
  s.hostSeatId ??= event.seatId;
  settleNamers(s);
  d.changed = true;
  return null;
};

const leave: Handler<"leave"> = (d, event) => {
  const s = d.state;
  const seat = seatOf(s, event.seatId);
  if (!seat || seat.left) return "not_in_game";
  if (s.phase === "lobby") {
    s.seats = s.seats.filter((other) => other.id !== seat.id);
    if (s.hostSeatId === seat.id) s.hostSeatId = (s.seats.find(isHere) ?? s.seats[0])?.id ?? null;
    settleNamers(s);
    if (s.seats.length === 0) enter(d, "abandoned", null, "abandoned");
  } else {
    seat.left = true;
    touch(d, seat);
  }
  d.changed = true;
  return null;
};

const switchTeam: Handler<"switch_team"> = (d, event) => {
  const s = d.state;
  const seat = seatOf(s, event.seatId);
  if (!isTeam(event.team)) return "bad_event";
  if (!seat) return "not_in_game";
  if (s.phase !== "lobby") return "started";
  if (seat.team === event.team) return "no_change";
  if (teamSeats(s, event.team).length >= RULES.teamMax) return "full";
  // Goes to the end of the order, as if they had just sat down on that side.
  s.seats = [...s.seats.filter((other) => other.id !== seat.id), { ...seat, team: event.team }];
  touch(d, need(seatOf(s, seat.id)));
  settleNamers(s);
  d.changed = true;
  return null;
};

const nameTeam: Handler<"name_team"> = (d, event) => {
  const s = d.state;
  const seat = seatOf(s, event.seatId);
  if (s.phase !== "lobby") return "started";
  if (!seat) return "not_in_game";
  if (s.teamNamers[seat.team] !== seat.id) return "not_namer";
  const { name } = event;
  if (!name || shapeTeamName(name) !== name || [...name].length > RULES.teamNameMaxChars) return "bad_event";
  if (sameTeamName(name, teamLabel(s.teamNames, otherTeam(seat.team)))) return "taken";
  if (s.teamNames[seat.team] === name) return "no_change";
  s.teamNames[seat.team] = name;
  d.changed = true;
  return null;
};

const start: Handler<"start"> = (d, event) => {
  const s = d.state;
  const seat = seatOf(s, event.seatId);
  if (s.phase !== "lobby") return "started";
  if (!seat) return "not_in_game";
  if (s.hostSeatId !== seat.id) return "not_host";
  touch(d, seat);
  if (TEAM_IDS.some((team) => teamSeats(s, team).filter(isHere).length < RULES.teamMin)) return "team_empty";
  const { boards, closingBoards } = event;
  if (!Array.isArray(boards) || !Array.isArray(closingBoards)) return "bad_boards";
  const all = [...boards, ...closingBoards];
  if (
    boards.length !== RULES.boardsPerGame ||
    closingBoards.length < RULES.closingQuestions ||
    closingBoards.length > RULES.closingQuestions + 1 ||
    new Set(all.map((b) => b?.id)).size !== all.length ||
    !all.every((b) => isRecord(b) && Array.isArray(b.answers) && b.answers.every(isRecord) && isPlayableBoard(b))
  ) {
    return "bad_boards";
  }
  s.boards = boards;
  s.closingBoards = closingBoards;
  startBoard(d, 0);
  return null;
};

const submit: Handler<"submit"> = (d, event) => {
  const s = d.state;
  const seat = seatOf(s, event.seatId);
  if (!seat || seat.left) return "not_in_game";
  if (typeof event.submissionId !== "string" || !event.submissionId) return "bad_event";
  if (!INPUT_PHASES.includes(s.phase)) return event.phaseKey === phaseKey(s) ? "wrong_phase" : "stale";
  if (event.phaseKey !== phaseKey(s)) return "stale";
  const { receivedAtMs } = event;
  const receivedAt = typeof receivedAtMs === "number" && Number.isFinite(receivedAtMs) ? Math.min(receivedAtMs, d.nowMs) : d.nowMs;
  if (receivedAt > need(s.deadlineAt) + RULES.submitGraceMs) return "too_late";
  const text = cleanAnswerText(event.text);
  if (!text) return "empty";
  const answer: Submission = { id: event.submissionId, seatId: seat.id, team: seat.team, text, receivedAt };

  if (s.phase === "closing") {
    const { submissions } = need(s.closing);
    if (submissions.some((x) => x.seatId === seat.id || x.id === answer.id)) return "already_answered";
    submissions.push(answer);
  } else {
    const b = need(s.board);
    if (s.phase === "tip_off") {
      if (b.openers[seat.team] !== seat.id) return "not_your_turn";
      if (b.tipOff.some((x) => x.team === seat.team || x.id === answer.id)) return "already_answered";
      b.tipOff.push(answer);
    } else {
      const turn = need(s.phase === "turn" ? b.turn : b.swing);
      if (turn.seatId !== seat.id) return "not_your_turn";
      askJudge(d, s.phase === "turn" ? "turn" : "swing", b.boardId, [answer]);
    }
  }
  touch(d, seat);
  seat.timeouts = 0;
  seat.answers = (seat.answers ?? 0) + 1;
  d.changed = true;
  return null;
};

const verdict: Handler<"verdict"> = (d, event) => {
  const s = d.state;
  if (s.phase !== "judging" || s.judging?.id !== event.judgingId) return "stale";
  // All or nothing: a half-judged Tip-Off would reveal one side's answer early.
  const { verdicts } = event;
  if (!isRecord(verdicts)) return "bad_event";
  if (!s.judging.submissions.every((x) => Object.hasOwn(verdicts, x.id) && validVerdict(verdicts[x.id]))) {
    return "bad_event";
  }
  settle(d, event.verdicts);
  return null;
};

const deadline: Handler<"deadline"> = (d, event) => {
  const s = d.state;
  if (event.phaseKey !== phaseKey(s)) return "stale";
  if (s.deadlineAt === null) return "wrong_phase";
  // An answer sent in time may arrive late, or have to wait its turn to be saved. Nobody can end its phase before then.
  if (d.nowMs < s.deadlineAt + endGraceMs(s.phase)) return "not_due";

  switch (s.phase) {
    case "board_intro":
      startTipOff(d, 0);
      break;
    case "tip_off":
      closeTipOff(d);
      break;
    case "tip_off_reveal":
      afterTipOffReveal(d);
      break;
    case "turn":
    case "swing": {
      const b = need(s.board);
      finishTurn(d, need(seatOf(s, need(b.swing ?? b.turn).seatId)), "timeout", null);
      break;
    }
    case "judging": {
      const fallback = isRecord(event.fallback) ? event.fallback : {};
      // A Map, then own properties: an id such as "__proto__" can't set a prototype (CR1.3, F7).
      const safe = new Map<string, Verdict>();
      for (const x of need(s.judging).submissions) {
        const given = Object.hasOwn(fallback, x.id) ? fallback[x.id] : null;
        // No verdict at all means the judge crashed: that is our failure, so it counts as a degraded "no".
        safe.set(x.id, validVerdict(given) ? given : { kind: "none", degraded: true });
      }
      settle(d, Object.fromEntries(safe));
      break;
    }
    case "turn_result":
      afterTurnResult(d);
      break;
    case "swing_result":
      startBoardReveal(d);
      break;
    case "board_reveal":
      afterBoardReveal(d);
      break;
    case "halftime":
      startBoard(d, need(s.board).index + 1);
      break;
    case "closing_intro":
      enter(d, "closing", RULES.ms.closing, `closing:${need(s.closing).index + 1}:ask`);
      break;
    case "closing":
      closeClosing(d);
      break;
    case "closing_reveal":
      afterClosingReveal(d);
      break;
    default:
      return "wrong_phase";
  }
  return null;
};

const presence: Handler<"presence"> = (d, event) => {
  if (event.acted === undefined) return null;
  const seat = seatOf(d.state, event.acted);
  if (!seat || seat.left) return "not_in_game";
  if (seat.timeouts > 0 || seat.away) d.changed = true;
  seat.timeouts = 0;
  touch(d, seat);
  return null;
};

const apply = (d: Draft, event: GameEvent): RejectReason | null => {
  switch (event.type) {
    case "join":
      return join(d, event);
    case "leave":
      return leave(d, event);
    case "switch_team":
      return switchTeam(d, event);
    case "name_team":
      return nameTeam(d, event);
    case "start":
      return start(d, event);
    case "submit":
      return submit(d, event);
    case "verdict":
      return verdict(d, event);
    case "deadline":
      return deadline(d, event);
    case "presence":
      return presence(d, event);
    default:
      return "bad_event";
  }
};

export const reduce = (state: GameState, event: GameEvent, nowMs: number): ReduceResult => {
  const reject = (reason: RejectReason): ReduceResult => ({ state, effects: [], reason });
  if (typeof event !== "object" || event === null || !Number.isFinite(nowMs)) return reject("bad_event");
  if (isOver(state)) return reject("over");

  const d = draftOf(state, nowMs);
  const commit = (): ReduceResult => {
    d.state.version = state.version + 1;
    return { state: d.state, effects: d.effects };
  };
  // Whatever this event is, it doesn't apply to a game that was over long before it.
  if (state.phase !== "lobby" && overdueMs(state, nowMs) > RULES.abandonAfterMs) {
    d.state.judging = null;
    enter(d, "abandoned", null, "abandoned");
    return commit();
  }
  const seen = isRecord(event.seen) ? event.seen : undefined;
  welcomeBack(d, seen);
  refreshPresence(d, seen);
  // The seat acting right now is here, whatever its last heartbeat said. Only for a seat that is really in the game.
  const actor =
    event.type === "submit" || event.type === "start" || event.type === "switch_team" || event.type === "name_team"
      ? seatOf(d.state, event.seatId)
      : undefined;
  if (actor && !actor.left) touch(d, actor);

  if (!endIfDeserted(d)) {
    const before = { phase: d.state.phase, step: d.state.step };
    const reason = apply(d, event);
    // A rejected event changes nothing, except that people noticed away stay noticed on the next real event.
    if (reason) return reject(reason);
    if (!isOver(d.state) && !endIfDeserted(d)) {
      handOff(d);
      closeIfAllIn(d);
    }
    if (before.step !== d.state.step) d.changed = true;
  }
  if (!d.changed) return reject("no_change");
  return commit();
};
