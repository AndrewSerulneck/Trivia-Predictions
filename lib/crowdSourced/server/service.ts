import "server-only";

import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { broadcastPrivate } from "@/lib/liveGameBroadcast";
import { maybeRequireActiveVenuePresence } from "@/lib/venuePresence";
import { checkContent } from "@/lib/crowdSourced/content/contentLine";
import { createGame, isOver, phaseKey, reduce } from "@/lib/crowdSourced/engine";
import { isCrowdSourcedOpenAt } from "@/lib/crowdSourced/flags";
import { judgeSubmissions, localVerdicts } from "@/lib/crowdSourced/judge";
import {
  CODE_LENGTH, CODE_LETTERS, GAME_EVENT, TEAM_EVENT, cleanCode, gameChannel, teamChannel,
  type GameBroadcast, type GamePayload, type LobbiesPayload, type People, type SuggestionBroadcast, type TickPayload,
} from "@/lib/crowdSourced/live";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { selectBoards } from "@/lib/crowdSourced/selectBoards";
import { judgeDeps } from "@/lib/crowdSourced/server/judging";
import { cleanTeamName } from "@/lib/crowdSourced/server/teamName";
import {
  commitGame, createGameRow, findGame, loadGame, readLobbies, readStartData, saveSuggestions, setShowOnTv, touchGame,
  type CommitOutcome, type Load, type LoadedGame, type Lobbies, type SeatChange,
} from "@/lib/crowdSourced/server/store";
import { payGame } from "@/lib/crowdSourced/server/points";
import { tellTv, tellTvOff } from "@/lib/crowdSourced/server/tv";
import { EMPTY_SUGGESTIONS, addSuggestion, type SuggestionLog } from "@/lib/crowdSourced/suggestions";
import type { Board, GameEvent, GameState, Judging, RejectReason, TeamId } from "@/lib/crowdSourced/types";
import { publicView, seatView } from "@/lib/crowdSourced/view";

/**
 * Crowd Sourced on the server (docs/crowd-sourced-plan.md §7): load the game, ask the engine, commit what it said, tell
 * the phones. Every change goes through `apply`. The clock is the database's, so instances never disagree.
 */

export type FailCode =
  | RejectReason
  | "already_seated" | "blocked" | "busy" | "gone" | "in_another_game" | "limited" | "no_boards" | "no_game" | "no_profile" | "not_available" | "wrong_venue";

export type Failure = { ok: false; status: number; code: FailCode; game?: GamePayload; other?: { gameId: string; code: string } };
export type Result<T> = { ok: true; body: T } | Failure;

export const fail = (status: number, code: FailCode, extra: Partial<Failure> = {}): Failure => ({ ok: false, status, code, ...extra });

/**
 * Ten phones can answer in the same instant (Closing Time), and each commit beats the other nine. Waiting a short random
 * while lets them through one by one. They keep trying for longer than the phase waits for them (`collectGraceMs`).
 */
const CAS_LIMIT_MS = 4_000;
const BACKOFF = { stepMs: 10, maxMs: 80 } as const;
/** Tries at a lobby code nobody has. */
const CODE_TRIES = 16;

const backOff = (attempt: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, Math.random() * Math.min(BACKOFF.maxMs, BACKOFF.stepMs * 2 ** attempt)));

/** Every attempt lost to another phone's. */
const casExhausted = (what: string, attempts: number): Failure => {
  console.error("[CrowdSourced] cas-exhausted", { what, attempts });
  return fail(503, "busy");
};

const IDLE = { lobbyMs: RULES.staleLobbyAfterMs, awayMs: RULES.awayAfterMs };

const REJECT_STATUS: Partial<Record<RejectReason, number>> = {
  bad_event: 400, empty: 400, not_in_game: 403, not_host: 403, not_namer: 403, not_your_turn: 403,
};

/** What the letters in CODE_LETTERS could still spell. */
const BAD_CODE = /KKK|F+C?K|FGT|FGG|C[NM]T|NGG|NGR|SHT|D[CK]K|CCK|TWT|PSS|SLT|WHR|RPD|JZZ|CLT/;

export const newCode = (): string => {
  for (;;) {
    const code = Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join("");
    if (!BAD_CODE.test(code)) return code;
  }
};

export const newKey = (): string => randomBytes(18).toString("base64url");

/** Reaches every phone in the game, so it says nothing about the person. */
export const newSeatId = (): string => `s${randomBytes(6).toString("hex")}`;

// ---------------------------------------------------------------------------------------------------------------------
// What phones are told

const peopleOf = (game: LoadedGame): People => Object.fromEntries(game.seats.map((s) => [s.seatId, { name: s.name }]));

const broadcastOf = (game: LoadedGame, state: GameState): GameBroadcast => ({
  view: publicView(state),
  people: peopleOf(game),
  serverNowMs: game.nowMs,
});

/** Every phone in the game, and the bar's TV if the game is on it (TV display plan D3). Both sends at once. */
const tellEveryone = async (gameId: string, game: LoadedGame, state: GameState): Promise<boolean> => {
  const [phones] = await Promise.all([
    broadcastPrivate(gameChannel(game.channelKey), GAME_EVENT, { ...broadcastOf(game, state) }),
    tellTv(gameId, game, state),
  ]);
  return phones;
};

export const payloadOf = (
  gameId: string,
  game: LoadedGame,
  state: GameState,
  seatId: string | null,
  /** `showOnTv`: what was saved just now, newer than the read. */
  extra: Pick<GamePayload, "changed" | "reason"> & Partial<Pick<GamePayload, "showOnTv">>,
): GamePayload => {
  const me = seatId ? seatView(state, seatId, game.suggestions ?? EMPTY_SUGGESTIONS) : null;
  return {
    ok: true,
    gameId,
    code: game.code,
    ...broadcastOf(game, state),
    me,
    channels: {
      game: gameChannel(game.channelKey),
      team: me && state.phase !== "lobby" ? teamChannel(game.teamChannelKeys[me.team]) : null,
    },
    showOnTv: game.showOnTv,
    // Only a read made as the player knows whom they hid. Without it, their phone keeps what it knew.
    ...(game.blocked ? { blocked: game.blocked } : {}),
    ...extra,
  };
};

// ---------------------------------------------------------------------------------------------------------------------
// The one way a game changes

/** Only the boards players have reached, so an unplayed one can come up again. */
export const boardsShown = (state: GameState): string[] => {
  const boards = state.closing ? state.boards : state.boards.slice(0, state.board ? state.board.index + 1 : 0);
  const closing = state.closing ? state.closingBoards.slice(0, state.closing.index + 1) : [];
  return [...boards, ...closing].map((b) => b.id);
};

/** All that stays of a game once its state is emptied. Holds nothing anyone typed. */
const summaryOf = (state: GameState): Record<string, unknown> | null =>
  isOver(state)
    ? {
        phase: state.phase,
        reason: state.result?.reason ?? null,
        winners: state.result?.winners ?? [],
        scores: state.scores,
        boardsFinished: state.boardsFinished,
        bestRound: state.bestRound,
        closingPoints: state.closingPoints,
        // `away` too: most people who leave just put the phone down.
        seats: state.seats.map((s) => ({ id: s.id, team: s.team, left: s.left, away: s.away, answers: s.answers ?? 0 })),
      }
    : null;

const judgedBoard = (state: GameState, judging: Judging): Board | undefined =>
  [...state.boards, ...state.closingBoards].find((b) => b.id === judging.boardId);

const fallbackFor = (state: GameState): Extract<GameEvent, { type: "deadline" }>["fallback"] => {
  const board = state.judging ? judgedBoard(state, state.judging) : undefined;
  return state.judging && board ? localVerdicts(board, state.judging) : undefined;
};

interface Change {
  event: GameEvent;
  seat?: SeatChange | null;
}

interface ApplyInput {
  gameId: string;
  /** Null: the server acting for itself. */
  userId: string | null;
  /** False: this goes through even when the player's phone has sent too many requests. */
  enforceLimit?: boolean;
  /**
   * Works out the event from the game as it is now. Called again if another phone got there first. `firstMs` is the
   * clock of the first call, when the request arrived.
   */
  change: (game: LoadedGame, state: GameState, firstMs: number) => Change | Failure | Promise<Change | Failure>;
}

type Applied =
  | { ok: true; game: LoadedGame; state: GameState; changed: boolean; reason?: RejectReason }
  | Failure;

const COMMIT_FAILURE: Partial<Record<CommitOutcome, Failure>> = {
  not_found: fail(404, "no_game"),
  wrong_venue: fail(403, "wrong_venue"),
  user_not_found: fail(403, "no_profile"),
  in_another_game: fail(409, "in_another_game"),
  already_seated: fail(409, "already_seated"),
};

type Opened = { ok: true; game: LoadedGame; state: GameState } | Failure;

/** The same questions before anything is read out of a game: is it there, switched on here, and this player's? */
const opened = (load: Load, enforceLimit: boolean): Opened => {
  if (!load.found) return fail(404, "no_game");
  if (!isCrowdSourcedOpenAt(load.member ? load.game : load)) return fail(404, "not_available");
  if (!load.member) return fail(403, "not_in_game");
  if (enforceLimit && load.game.limited) return fail(429, "limited");
  return load.game.state ? { ok: true, game: load.game, state: load.game.state } : fail(404, "gone");
};

/** Reads again after losing a race. Not as the player: our retries mustn't count against their requests. */
const openAgain = async (gameId: string, first: LoadedGame | null, attempt: number): Promise<Opened> => {
  await backOff(attempt);
  const read = await openAs(gameId, null);
  return read.ok && first ? { ...read, game: { ...read.game, seatId: first.seatId, seatVenueId: first.seatVenueId } } : read;
};

export const openAs = async (gameId: string, userId: string | null, enforceLimit = true): Promise<Opened> =>
  opened(await loadGame(gameId, userId), enforceLimit);

const apply = async (input: ApplyInput): Promise<Applied> => {
  const startedAt = Date.now();
  let first: LoadedGame | null = null;
  let what = "";
  let attempt = 0;
  for (; Date.now() - startedAt <= CAS_LIMIT_MS; attempt += 1) {
    const read: Opened = attempt === 0 ? await openAs(input.gameId, input.userId, input.enforceLimit) : await openAgain(input.gameId, first, attempt);
    if (!read.ok) return read;
    const game: LoadedGame = read.game;
    const { state } = read;
    first ??= game;

    const change = await input.change(game, state, first.nowMs);
    if ("ok" in change) return change;
    what = change.event.type;
    const seen = Object.fromEntries(game.seats.map((s) => [s.seatId, s.lastSeenMs]));
    const result = reduce(state, { ...change.event, seen }, game.nowMs);
    if (result.reason) return { ok: true, game, state, changed: false, reason: result.reason };

    const next = result.state;
    const outcome = await commitGame({
      gameId: input.gameId,
      expectedVersion: state.version,
      state: next,
      phaseKey: phaseKey(next),
      boardIds: boardsShown(next),
      withContent: state.phase === "lobby" && next.boards.length > 0,
      summary: summaryOf(next),
      seat: change.seat ?? null,
    });
    if (outcome === "conflict") continue;
    if (outcome === "over" || outcome === "full" || outcome === "started") return { ok: true, game, state, changed: false, reason: outcome };
    if (outcome !== "committed") return COMMIT_FAILURE[outcome] ?? fail(503, "busy");

    // A new player isn't in the seats that were read before they joined.
    const told = change.seat ? await reread(input.gameId, game) : game;
    const judging = result.effects.find((e) => e.type === "judge");
    if (judging?.type !== "judge") {
      // The points never hold up the ending, and can't fail it.
      await Promise.all([tellEveryone(input.gameId, told, next), next.phase === "complete" ? payGame(input.gameId, null) : null]);
      return { ok: true, game: told, state: next, changed: true };
    }
    // The answer is locked in. Judge it while the phones hear that it's being judged.
    const board = judgedBoard(next, judging.judging);
    const [, verdicts] = await Promise.all([
      tellEveryone(input.gameId, told, next),
      board
        ? judgeSubmissions(board, judging.judging, judgeDeps()).catch((error: unknown) => {
            console.error("[CrowdSourced] judge-failed", { message: error instanceof Error ? error.message : String(error) });
            return null;
          })
        : null,
    ]);
    // No verdict: any phone's `advance` settles it once the judging time is up.
    if (!verdicts) return { ok: true, game: told, state: next, changed: true };
    const settled = await apply({
      gameId: input.gameId,
      userId: null,
      change: () => ({ event: { type: "verdict", judgingId: judging.judging.id, verdicts } }),
    });
    return settled.ok
      ? { ...settled, changed: true, reason: undefined }
      : { ok: true, game: told, state: next, changed: true };
  }
  return casExhausted(what, attempt);
};

const reread = async (gameId: string, before: LoadedGame): Promise<LoadedGame> => {
  const load = await loadGame(gameId, null);
  return load.found && load.member ? load.game : before;
};

const finish = (gameId: string, seatId: string | null, applied: Applied): Result<GamePayload> => {
  if (!applied.ok) return applied;
  const { game, state, changed, reason } = applied;
  const payload = payloadOf(gameId, game, state, seatId, { changed, ...(reason ? { reason } : {}) });
  if (!reason || reason === "no_change") return { ok: true, body: payload };
  return fail(REJECT_STATUS[reason] ?? 409, reason, { game: payload });
};

/** The presence rule of every venue game, against the player's OWN venue. Throws; the route answers. */
export const requirePresence = async (userId: string, venueId: string | null): Promise<void> => {
  await maybeRequireActiveVenuePresence({ userId, venueId: venueId ?? "" });
};

// ---------------------------------------------------------------------------------------------------------------------
// Lobbies

/** Ends a game nobody is in any more. A game with people in it is left exactly as it was. */
export const closeIfDeserted = async (gameId: string): Promise<boolean> => {
  const applied = await apply({ gameId, userId: null, change: () => ({ event: { type: "presence" } }) });
  return applied.ok ? isOver(applied.state) : applied.code === "no_game" || applied.code === "gone";
};

/** What the first screen reads. Opening or joining also closes this bar's deserted games: there is no cron. */
const tidy = async (userId: string): Promise<Lobbies | Failure> => {
  const lobbies = await readLobbies(userId, IDLE);
  if (!lobbies) return fail(403, "no_profile");
  if (!isCrowdSourcedOpenAt(lobbies)) return fail(404, "not_available");
  await requirePresence(userId, lobbies.venueId);
  for (const gameId of lobbies.stale) await closeIfDeserted(gameId);
  return lobbies;
};

export const listLobbies = async (userId: string): Promise<Result<LobbiesPayload>> => {
  const lobbies = await readLobbies(userId, IDLE);
  if (!lobbies) return fail(403, "no_profile");
  if (!isCrowdSourcedOpenAt(lobbies)) return fail(404, "not_available");
  return {
    ok: true,
    body: {
      ok: true,
      lobbies: lobbies.lobbies.map((l) => ({
        code: l.code, host: l.host, regulars: l.regulars, walkIns: l.walk_ins,
        ...(l.seats ? { seats: l.seats.map((s) => ({ name: s.name, team: s.team, away: s.away })) } : {}),
        ...(l.names ? { names: { regulars: l.names.regulars ?? null, walk_ins: l.names.walk_ins ?? null } } : {}),
      })),
      mine: lobbies.mine ? { gameId: lobbies.mine.id, code: lobbies.mine.code, phase: lobbies.mine.phase } : null,
      serverNowMs: lobbies.nowMs,
    },
  };
};

/** A player sits in one game at a time. One they're in that everybody else has left is closed, not held against them. */
const inAnotherGame = async (mine: Lobbies["mine"]): Promise<Failure | null> =>
  !mine || (await closeIfDeserted(mine.id))
    ? null
    : fail(409, "in_another_game", { other: { gameId: mine.id, code: mine.code } });

export const createLobby = async (userId: string, team: TeamId): Promise<Result<GamePayload>> => {
  const lobbies = await tidy(userId);
  if ("ok" in lobbies) return lobbies;
  const busy = await inAnotherGame(lobbies.mine);
  if (busy) return busy;

  const gameId = randomUUID();
  const seatId = newSeatId();
  const { state } = reduce(
    createGame({ seed: randomInt(2 ** 32), nowMs: lobbies.nowMs }),
    { type: "join", seatId, team },
    lobbies.nowMs,
  );
  for (let attempt = 0; attempt < CODE_TRIES; attempt += 1) {
    const outcome = await createGameRow({
      gameId, userId, seatId, team, code: newCode(), channelKey: newKey(),
      teamChannelKeys: { regulars: newKey(), walk_ins: newKey() }, state, phaseKey: phaseKey(state),
    });
    if (outcome === "code_taken") continue;
    if (outcome === "user_not_found") return fail(403, "no_profile");
    if (outcome === "in_another_game") return fail(409, "in_another_game");
    return viewGame(userId, gameId);
  }
  return fail(503, "busy");
};

export const joinLobby = async (userId: string, rawCode: string, team: TeamId): Promise<Result<GamePayload>> => {
  const code = cleanCode(rawCode);
  if (!code) return fail(404, "no_game");
  const lobbies = await tidy(userId);
  if ("ok" in lobbies) return lobbies;
  // Looked up at this player's own bar only, so a code from another one is simply not found.
  const found = await findGame(userId, code);
  if (!found?.gameId) return fail(404, "no_game");
  const { gameId } = found;
  if (lobbies.mine && lobbies.mine.id !== gameId) {
    const busy = await inAnotherGame(lobbies.mine);
    if (busy) return busy;
  }

  const first = await takeSeat(userId, gameId, team);
  // Two taps at once: the other one got the seat, so this one goes to it.
  return !first.ok && first.code === "already_seated" ? takeSeat(userId, gameId, team) : first;
};

const takeSeat = async (userId: string, gameId: string, team: TeamId): Promise<Result<GamePayload>> => {
  const load = await loadGame(gameId, userId);
  const existing = load.found && load.member ? load.game.seatId : null;
  const seatId = existing ?? newSeatId();
  const applied = await apply({
    gameId,
    userId: existing ? userId : null,
    change: (_game, state) => ({
      event: { type: "join", seatId, team: state.seats.find((s) => s.id === seatId)?.team ?? team },
      seat: { op: "join", seat_id: seatId, user_id: userId },
    }),
  });
  // Not in the game, so not shown any of it.
  if (applied.ok && applied.reason && !existing) return fail(409, applied.reason);
  return finish(gameId, seatId, applied);
};

// ---------------------------------------------------------------------------------------------------------------------
// One game

export const viewGame = async (userId: string, gameId: string): Promise<Result<GamePayload>> => {
  const read = await openAs(gameId, userId);
  // Its text is erased, its result isn't: a payment that failed at the end can still be made.
  if (!read.ok && read.code === "gone") await payGame(gameId, userId);
  if (!read.ok) return read;
  const body = payloadOf(gameId, read.game, read.state, read.game.seatId, { changed: false });
  // Pays whatever wasn't paid at the end, then says what this player got.
  const award = read.state.phase === "complete" ? await payGame(gameId, userId) : undefined;
  return { ok: true, body: award === undefined ? body : { ...body, award } };
};

export type Action =
  | { type: "return" | "leave" | "start" }
  | { type: "switch_team"; team: TeamId }
  | { type: "name_team"; name: string }
  | { type: "submit"; phaseKey: string; submissionId: string; text: string };

export const act = async (userId: string, gameId: string, action: Action): Promise<Result<GamePayload>> => {
  let seatId = "";
  let checked = false;
  const applied = await apply({
    gameId,
    userId,
    // Walking out must always work: a player who can't leave can't join another game.
    enforceLimit: action.type !== "leave",
    change: async (game, state, firstMs) => {
      seatId = game.seatId ?? "";
      // Nor does leaving ask where the player is by then.
      if (!checked && action.type !== "leave") await requirePresence(userId, game.seatVenueId);
      checked = true;
      switch (action.type) {
        case "return":
          return {
            event: { type: "join", seatId, team: state.seats.find((s) => s.id === seatId)?.team ?? "regulars" },
            seat: { op: "join", seat_id: seatId, user_id: userId },
          };
        case "leave":
          return { event: { type: "leave", seatId }, seat: { op: "leave", seat_id: seatId, user_id: userId } };
        case "switch_team":
          return { event: { type: "switch_team", seatId, team: action.team } };
        case "name_team": {
          const cleaned = cleanTeamName(action.name);
          if (cleaned.ok) return { event: { type: "name_team", seatId, name: cleaned.name } };
          if (cleaned.reason === "blocked") return fail(409, "blocked");
          // The box allows neither an empty name nor a longer one.
          return fail(400, cleaned.reason === "empty" ? "empty" : "bad_event");
        }
        case "submit":
          // In time or not by when it arrived, so our own retries never cost the player the question.
          return { event: { ...action, seatId, receivedAtMs: firstMs } };
        case "start": {
          // Anyone but the host is refused by the engine; don't read the pool for them.
          if (state.phase !== "lobby" || state.hostSeatId !== seatId) {
            return { event: { type: "start", seatId, boards: [], closingBoards: [] } };
          }
          const { boards, lastSeen } = await readStartData(gameId, RULES.recentBoardDays);
          const picked = selectBoards(boards, lastSeen, state.seed, game.nowMs);
          return picked ? { event: { type: "start", seatId, ...picked } } : fail(409, "no_boards");
        }
      }
    },
  });
  return finish(gameId, seatId || null, applied);
};

/**
 * Whoever opened the lobby puts the game on the bar's TV or keeps it off (docs/crowd-sourced-plan.md D120). Only before
 * it starts. Not a move in the game, so the engine isn't asked and nobody else's phone is told.
 */
export const showOnTv = async (userId: string, gameId: string, show: boolean): Promise<Result<GamePayload>> => {
  const read = await openAs(gameId, userId);
  if (!read.ok) return read;
  const { game, state } = read;
  if (!game.seatId || state.hostSeatId !== game.seatId) return fail(403, "not_host");
  if (state.phase !== "lobby") return fail(409, "started");
  await requirePresence(userId, game.seatVenueId);
  if (game.showOnTv !== show && !(await setShowOnTv(gameId, show))) return fail(409, "over");
  // A TV showing this lobby lets it go now, not on its next poll.
  if (game.showOnTv && !show) await tellTvOff(gameId);
  return { ok: true, body: payloadOf(gameId, game, state, game.seatId, { changed: game.showOnTv !== show, showOnTv: show }) };
};

export const suggest = async (
  userId: string,
  gameId: string,
  input: { id: string; turnKey: string; text: string },
): Promise<Result<GamePayload>> => {
  const startedAt = Date.now();
  let first: LoadedGame | null = null;
  let attempt = 0;
  for (; Date.now() - startedAt <= CAS_LIMIT_MS; attempt += 1) {
    const read: Opened = attempt === 0 ? await openAs(gameId, userId) : await openAgain(gameId, first, attempt);
    if (!read.ok) return read;
    const game: LoadedGame = read.game;
    const { state } = read;
    first ??= game;
    const { seatId } = game;
    if (!seatId) return fail(403, "not_in_game");
    if (attempt === 0) await requirePresence(userId, game.seatVenueId);

    const before = game.suggestions ?? EMPTY_SUGGESTIONS;
    const answer = (log: SuggestionLog, extra: Pick<GamePayload, "changed" | "reason">): GamePayload =>
      payloadOf(gameId, { ...game, suggestions: log }, state, seatId, extra);
    // It would reach other phones unjudged, so the word list comes first.
    if (checkContent(input.text) === "blocked") {
      return fail(409, "blocked", { game: answer(before, { changed: false, reason: "blocked" }) });
    }
    const { log, reason } = addSuggestion(state, before, { ...input, seatId }, game.nowMs);
    // Sent twice by a shaky connection: the first one counted.
    if (reason === "already_answered") return { ok: true, body: answer(before, { changed: false, reason }) };
    if (reason) return fail(REJECT_STATUS[reason] ?? 409, reason, { game: answer(before, { changed: false, reason }) });
    if (!(await saveSuggestions(gameId, game.suggestionsRev, log))) continue;

    const mine = log.items[log.items.length - 1];
    const message: SuggestionBroadcast = { turnKey: log.turnKey, suggestion: { id: mine.id, seatId: mine.seatId, text: mine.text } };
    const seat = state.seats.find((s) => s.id === seatId);
    await Promise.all([
      broadcastPrivate(teamChannel(game.teamChannelKeys[mine.team]), TEAM_EVENT, { ...message }),
      // Suggesting is playing: someone skipped for timing out is back in the order.
      seat && (seat.timeouts > 0 || seat.away)
        ? apply({ gameId, userId: null, change: () => ({ event: { type: "presence", acted: seatId } }) })
        : null,
    ]);
    return { ok: true, body: answer(log, { changed: true }) };
  }
  return casExhausted("suggest", attempt);
};

/**
 * A phone's clock reached zero, or it has been quiet for a while. Carries no choice of the player's (the server decides
 * whether anything is due), so it needs a seat but not a fresh presence check. Almost every call ends at the touch.
 */
export const advance = async (
  userId: string,
  gameId: string,
  key: string | null,
): Promise<Result<GamePayload | TickPayload>> => {
  const touch = await touchGame(gameId, userId);
  if (!touch) return fail(404, "no_game");
  if (!isCrowdSourcedOpenAt(touch)) return fail(404, "not_available");
  if (!touch.seatId) return fail(403, "not_in_game");
  if (touch.limited) return fail(429, "limited");

  const due = key !== null && key === touch.phaseKey && touch.deadlineMs !== null && touch.nowMs >= touch.deadlineMs;
  // A lobby has no clock, so heartbeats are what notice a host who has gone.
  if (touch.ended || (!due && touch.phase !== "lobby")) {
    return { ok: true, body: { ok: true, changed: false, version: touch.version, phaseKey: touch.phaseKey, serverNowMs: touch.nowMs } };
  }
  const applied = await apply({
    gameId,
    userId: null,
    change: (_game, state) => ({
      event: due ? { type: "deadline", phaseKey: key, fallback: fallbackFor(state) } : { type: "presence" },
    }),
  });
  if (!applied.ok) return applied;
  // Losing the race to another phone is the normal case, not an error.
  const { game, state, changed, reason } = applied;
  return { ok: true, body: payloadOf(gameId, game, state, touch.seatId, { changed, ...(reason ? { reason } : {}) }) };
};
