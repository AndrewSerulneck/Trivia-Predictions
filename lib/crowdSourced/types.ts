export type TeamId = "regulars" | "walk_ins";

export const TEAM_IDS: readonly TeamId[] = ["regulars", "walk_ins"];

export type BoardStyle = "standard" | "spicy";

export interface BoardAnswer {
  id: string;
  label: string;
  aliases: string[];
  people: number;
}

/** One row of data/crowd-sourced/boards.json. Server-only: it holds the hidden answers. */
export interface Board {
  id: string;
  question: string;
  style: BoardStyle;
  topic: string;
  /** Everyone who was asked, including people whose answer isn't on the board. */
  people: number;
  answers: BoardAnswer[];
}

export type Phase =
  | "lobby"
  | "board_intro"
  | "tip_off"
  | "tip_off_reveal"
  | "turn"
  | "judging"
  | "turn_result"
  | "swing"
  | "swing_result"
  | "board_reveal"
  | "halftime"
  | "closing_intro"
  | "closing"
  | "closing_reveal"
  | "complete"
  | "abandoned";

/** A seat carries no name, user or venue: those live in the seats table, so deleting an account never edits a game. */
export interface Seat {
  id: string;
  team: TeamId;
  lastSeenAt: number;
  left: boolean;
  away: boolean;
  /** Turns in a row lost to the clock. */
  timeouts: number;
  /** Answers sent that counted as sent. Missing in a game that began before they were counted. */
  answers?: number;
  /**
   * The crowd this player's answers found, before multipliers: answers they put on the stage, and their team's best
   * Closing Time answer when it was theirs. Only names the game's MVP, which pays nothing (TV plan D7). Missing in a
   * game that began before it was counted.
   */
  found?: number;
}

export interface Submission {
  id: string;
  seatId: string;
  team: TeamId;
  text: string;
  /** When it reached the server, which may be well before it was saved. */
  receivedAt: number;
}

export interface JudgedSubmission extends Submission {
  answerId: string | null;
  unsafe: boolean;
  /** A "no" from local matching alone: no AI read it for crude words, so only the player who typed it sees it. */
  unchecked?: boolean;
}

export type Verdict =
  | { kind: "match"; answerId: string }
  | { kind: "none"; /** The AI judge was unavailable, so local matching alone said no. */ degraded?: boolean }
  | { kind: "unsafe" };

export type AskPhase = "tip_off" | "turn" | "swing" | "closing";

export interface Judging {
  id: string;
  from: AskPhase;
  boardId: string;
  submissions: Submission[];
  /** Clock left when the answer arrived, so a retry gets the same clock and judging time is free. */
  clockLeftMs: number;
}

export interface RevealedAnswer {
  answerId: string;
  team: TeamId;
  seatId: string;
}

export interface TurnState {
  id: string;
  seatId: string;
  duplicates: number;
  freeRetryUsed: boolean;
  /** Set while the player has the clock back after an answer that didn't count. */
  retry: "duplicate" | "unavailable" | null;
}

export type TurnOutcome = "hit" | "miss" | "timeout";

export interface TurnResult {
  seatId: string;
  team: TeamId;
  outcome: TurnOutcome;
  text: string | null;
  /** As on `JudgedSubmission`: the text stays on the server. */
  unchecked?: boolean;
  answerId: string | null;
  cleared: boolean;
}

export type GuessKind = "tip_off" | "turn" | "swing";

/** `repeat`: an answer already on the stage, which cost the player nothing but a retry. */
export type GuessOutcome = TurnOutcome | "repeat";

/** One guess of the round being played, for the bar's TV (TV plan D6). Never a teammate's suggestion. */
export interface GuessEntry {
  seatId: string;
  team: TeamId;
  kind: GuessKind;
  outcome: GuessOutcome;
  /** Null for a timeout or an unsafe answer. As on `TurnResult`, the text stays on the server until a view filters it. */
  text: string | null;
  unsafe?: boolean;
  unchecked?: boolean;
  /** The answer it matched: one now on the stage for a hit or a repeat. */
  answerId: string | null;
}

export interface BoardPlay {
  index: number;
  boardId: string;
  multiplier: number;
  /** In the order they joined the stage. Points are never stored; scoring.ts derives them. */
  revealed: RevealedAnswer[];
  pot: number;
  misses: number;
  holder: TeamId | null;
  pair: number;
  openers: Record<TeamId, string>;
  tipOff: Submission[];
  tipOffResult: { judged: JudgedSubmission[]; winner: TeamId | null } | null;
  turn: TurnState | null;
  turnResult: TurnResult | null;
  swing: TurnState | null;
  swingResult: TurnResult | null;
  paid: { team: TeamId; points: number } | null;
  /** Every guess of this round, in order. Missing in a game that began before it was kept: read it as empty. */
  log?: GuessEntry[];
}

export interface ClosingPlay {
  index: number;
  boardId: string;
  submissions: Submission[];
  result: {
    judged: JudgedSubmission[];
    best: Record<TeamId, { submissionId: string; answerId: string; points: number } | null>;
  } | null;
}

export interface GameResult {
  reason: "played" | "forfeit";
  winners: TeamId[];
}

/** Found by somebody, in a round or in Closing Time. `points` is its share of the crowd, never multiplied. */
export interface BestAnswer {
  boardId: string;
  answerId: string;
  seatId: string;
  points: number;
}

export interface GameState {
  schema: 1;
  version: number;
  seed: number;
  phase: Phase;
  /** Rises on every phase change. */
  step: number;
  phaseStartedAt: number;
  deadlineAt: number | null;
  /** Fires once per phase change on a phone; never again on a resync. */
  moment: string;
  hostSeatId: string | null;
  seats: Seat[];
  scores: Record<TeamId, number>;
  boards: Board[];
  closingBoards: Board[];
  board: BoardPlay | null;
  closing: ClosingPlay | null;
  judging: Judging | null;
  lastHolder: TeamId | null;
  boardsFinished: number;
  /** The most popular answer anyone has found so far; the first to find it keeps it. */
  bestAnswer: BestAnswer | null;
  /** The most points each team has taken in one round. */
  bestRound: Record<TeamId, number>;
  /** The part of each score that came from Closing Time. A game night settles a tie with it. */
  closingPoints: Record<TeamId, number>;
  result: GameResult | null;
  /** What each side calls itself (D144); null: the game's own name. Missing in a game from before. */
  teamNames: Record<TeamId, string | null>;
  /** The seat that may name each side, in the lobby: the first on it, and nobody else once it has a name (D145). */
  teamNamers: Record<TeamId, string | null>;
}

interface EventBase {
  /**
   * Latest heartbeat per seat. Pass it on EVERY event: a heartbeat alone isn't worth a commit, so it isn't kept in the
   * state, and a seat the engine hasn't heard from for 45 s counts as away.
   */
  seen?: Record<string, number>;
}

export type GameEvent = EventBase &
  (
    | { type: "join"; seatId: string; team: TeamId }
    | { type: "leave"; seatId: string }
    | { type: "switch_team"; seatId: string; team: TeamId }
    /** `name` is already cleaned and checked against the word lists (`server/teamName.ts`). */
    | { type: "name_team"; seatId: string; name: string }
    | { type: "start"; seatId: string; boards: Board[]; closingBoards: Board[] }
    | {
        type: "submit"; seatId: string; phaseKey: string; submissionId: string; text: string;
        /** When it reached the server, if saving it then took more than one try. Never from a phone. */
        receivedAtMs?: number;
      }
    | { type: "verdict"; judgingId: string; verdicts: Record<string, Verdict> }
    /** `fallback` holds local-match verdicts, used only when a judge crashed and its time ran out. */
    | { type: "deadline"; phaseKey: string; fallback?: Record<string, Verdict> }
    | { type: "presence"; /** A seat that did something other than answer (e.g. suggested). */ acted?: string }
  );

export type Effect =
  | { type: "moment"; key: string }
  | { type: "judge"; judging: Judging };

export type RejectReason =
  | "already_answered"
  | "bad_boards"
  | "bad_event"
  | "empty"
  | "full"
  | "not_due"
  | "not_host"
  | "not_in_game"
  | "not_your_turn"
  | "no_change"
  | "not_namer"
  | "over"
  | "stale"
  | "started"
  | "taken"
  | "team_empty"
  | "too_late"
  | "wrong_phase";

export interface ReduceResult {
  state: GameState;
  effects: Effect[];
  /** Set only when nothing changed. */
  reason?: RejectReason;
}
