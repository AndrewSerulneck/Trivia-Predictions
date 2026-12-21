import "server-only";

import { randomInt, randomUUID } from "node:crypto";
import { broadcastPrivate } from "@/lib/liveGameBroadcast";
import { createGame, phaseKey, reduce } from "@/lib/crowdSourced/engine";
import { areNightsOpenAt } from "@/lib/crowdSourced/flags";
import { gameChannel } from "@/lib/crowdSourced/live";
import { eveningOn, eveningsAt } from "@/lib/crowdSourced/nights/calendar";
import { NIGHT_EVENT, type NightBroadcast, type NightPayload } from "@/lib/crowdSourced/nights/live";
import { nightTeamLabel } from "@/lib/crowdSourced/nights/names";
import { openNight, reduceNight, seatedIn, type NightEvent, type NightFacts, type NightReject } from "@/lib/crowdSourced/nights/night";
import type { NightGame, NightGameResult, NightState } from "@/lib/crowdSourced/nights/shapes";
import { nightView } from "@/lib/crowdSourced/nights/show";
import { CROWD_SOURCED_NIGHT as NIGHT, CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { selectBoards } from "@/lib/crowdSourced/selectBoards";
import {
  commitNight, loadNight, openNightRow, readDueNights, readNightBoards, readNightsHere,
  type LoadedNight, type NewNightGame, type NightsHere, type StoredNight,
} from "@/lib/crowdSourced/server/nightStore";
import {
  boardsShown, closeIfDeserted, newCode, newKey, newSeatId, requirePresence, type FailCode,
} from "@/lib/crowdSourced/server/service";
import { readLobbies } from "@/lib/crowdSourced/server/store";
import { cleanTeamName } from "@/lib/crowdSourced/server/teamName";
import type { TeamNames } from "@/lib/crowdSourced/teamName";
import type { TeamId } from "@/lib/crowdSourced/types";

/**
 * Game nights on the server (docs/crowd-sourced-plan.md §9): read the night, ask the rules, commit what they said, tell
 * the phones. Nothing here runs by itself: a round starts on the request of somebody in the room. A round's games are
 * ordinary ones, made with everyone already in their seat, so from then on they are lib/crowdSourced/server/service.ts's.
 */

export type NightFailure = {
  ok: false; status: number; code: FailCode | NightReject | "no_night"; other?: { gameId: string; code: string };
};
export type NightAnswer = { ok: true; body: NightPayload } | NightFailure;

const fail = (status: number, code: NightFailure["code"], other?: NightFailure["other"]): NightFailure => ({ ok: false, status, code, ...(other ? { other } : {}) });

/** A whole room can sit down at once, and each change beats the others. */
const CAS_TRIES = 16;
const backOff = (attempt: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, Math.random() * Math.min(250, 25 * 2 ** attempt)));

/** A night is offered a day at most before it starts. */
const NEXT_WITHIN_MS = 12 * 60 * 60_000;

// ---------------------------------------------------------------------------------------------------------------------
// What the rules are told

const num = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) ? value : 0);

const pairOf = (value: unknown): [number, number] => {
  const sides = (typeof value === "object" && value !== null ? value : {}) as Partial<Record<TeamId, unknown>>;
  return [num(sides.regulars), num(sides.walk_ins)];
};

/** From the game's own summary. One closed by the hourly cleanup has no scores left. */
const resultOf = (game: NightGame, summary: Record<string, unknown>): NightGameResult => {
  const winners = Array.isArray(summary.winners) ? summary.winners : [];
  const forfeit = summary.phase === "complete" && summary.reason === "forfeit";
  return {
    reason: summary.phase !== "complete" ? "abandoned" : forfeit ? "forfeit" : "played",
    scores: pairOf(summary.scores),
    closing: pairOf(summary.closingPoints),
    stayed: forfeit ? game.teams[winners[0] === "regulars" ? 0 : 1] : null,
  };
};

const factsOf = ({ nowMs, night }: LoadedNight): NightFacts => ({
  nowMs,
  window: eveningOn(night.schedule, night.date, night.state.startsAt),
  members: Object.fromEntries(night.members.map((m) => [m.memberId, { seenAt: m.seenAt, busy: m.busy }])),
  ended: Object.fromEntries(
    night.state.games.flatMap((game) => {
      const row = night.games.find((g) => g.id === game.id);
      // A game whose row is gone can't end by itself.
      if (!row) return [[game.id, { reason: "abandoned", scores: [0, 0], closing: [0, 0], stayed: null }]];
      return row.ended ? [[game.id, resultOf(game, row.summary ?? {})]] : [];
    }),
  ),
  gameIds: Array.from({ length: Math.floor(NIGHT.teamsMax / 2) }, () => randomUUID()),
});

// ---------------------------------------------------------------------------------------------------------------------
// What phones are told

const viewOf = (loaded: LoadedNight): NightBroadcast["night"] => nightView(loaded.night.id, loaded.night.state, loaded.night.members, loaded.nowMs);

const tellEveryone = (loaded: LoadedNight): Promise<boolean> => {
  const message: NightBroadcast = { night: viewOf(loaded), serverNowMs: loaded.nowMs };
  return broadcastPrivate(gameChannel(loaded.night.channelKey), NIGHT_EVENT, { ...message });
};

const payloadOf = (loaded: LoadedNight, memberId: string | null): NightPayload => {
  const mine = loaded.night.state.members.find((m) => m.id === memberId && !m.left);
  return {
    ok: true,
    night: viewOf(loaded),
    next: null,
    me: mine ? { memberId: mine.id, team: mine.team } : null,
    channel: mine ? gameChannel(loaded.night.channelKey) : null,
    serverNowMs: loaded.nowMs,
  };
};

// ---------------------------------------------------------------------------------------------------------------------
// A round's games

const gameFor = (
  game: NightGame, names: TeamNames, seats: { id: string; team: TeamId }[], picked: NonNullable<ReturnType<typeof selectBoards>>, seed: number, nowMs: number,
): NewNightGame | null => {
  // The sides are the night's teams, by their names (D144). Named already, so nobody in the game is asked to name one.
  let state = { ...createGame({ seed, nowMs }), teamNames: names };
  for (const seat of seats) state = reduce(state, { type: "join", seatId: seat.id, team: seat.team }, nowMs).state;
  const started = reduce(state, { type: "start", seatId: state.hostSeatId ?? "", ...picked }, nowMs);
  return started.reason
    ? null
    : {
        id: game.id, round: game.round, code: newCode(), channelKey: newKey(),
        teamChannelKeys: { regulars: newKey(), walk_ins: newKey() }, state: started.state, phaseKey: phaseKey(started.state),
        boardIds: boardsShown(started.state), teams: game.teams, extraFor: game.extraFor,
      };
};

/** Null: too few questions to play. */
const makeGames = async (nightId: string, state: NightState, started: NightGame[], facts: NightFacts): Promise<NewNightGame[] | null> => {
  const seats = started.map((game) =>
    seatedIn(state, facts, game).map((m) => ({ id: m.id, team: (m.team === game.teams[0] ? "regulars" : "walk_ins") as TeamId })));
  const { boards, lastSeen, shown } = await readNightBoards(nightId, seats.map((table) => table.map((s) => s.id)), RULES.recentBoardDays);
  // The room can hear: a question another table has had, tonight or right now, counts as just seen.
  const heard: Record<string, number> = Object.fromEntries(shown.map((id) => [id, facts.nowMs]));
  const games: NewNightGame[] = [];
  for (const [i, game] of started.entries()) {
    const seed = randomInt(2 ** 32);
    const picked = selectBoards(boards, { ...lastSeen[i], ...heard }, seed, facts.nowMs);
    const label = (id: string): string => nightTeamLabel(state.teams.find((t) => t.id === id) ?? { name: -1 });
    const names: TeamNames = { regulars: label(game.teams[0]), walk_ins: label(game.teams[1]) };
    const made = picked && gameFor(game, names, seats[i], picked, seed, facts.nowMs);
    if (!picked || !made) return null;
    for (const board of [...picked.boards, ...picked.closingBoards]) heard[board.id] = facts.nowMs;
    games.push(made);
  }
  return games;
};

// ---------------------------------------------------------------------------------------------------------------------
// The one way a night changes

/** `memberId`: the caller's place, if they ever sat down. */
type Applied = { ok: true; loaded: LoadedNight; memberId: string | null } | NightFailure;

const REJECT_STATUS: Partial<Record<NightReject, number>> = { bad_event: 400, no_team: 404, not_in_night: 403, not_namer: 403 };

const apply = async (input: {
  nightId: string;
  /** Null: the server acting for itself. It goes on when the nights are switched off, so that one under way can end. */
  userId: string | null;
  /** `memberId`: theirs if they ever sat down. A failure stops, changing nothing. */
  event: (memberId: string | null) => NightEvent | NightFailure;
  /** The player must be at the bar, as for anything they choose in a game. Asked once, of the night's bar. */
  present?: boolean;
}): Promise<Applied> => {
  let memberId: string | null = null;
  for (let attempt = 0; attempt < CAS_TRIES; attempt += 1) {
    if (attempt) await backOff(attempt);
    // Only the first read is the player's: our retries mustn't count against them.
    const loaded = await loadNight(input.nightId, attempt ? null : input.userId);
    if (!loaded) return fail(404, "no_night");
    if (input.userId && !areNightsOpenAt(loaded)) return fail(404, "not_available");
    if (attempt === 0) memberId = loaded.night.memberId;
    if (attempt === 0 && input.present && input.userId) await requirePresence(input.userId, loaded.night.venueId);

    const event = input.event(memberId);
    if ("ok" in event) return event;
    // Walking out must always work.
    if (loaded.limited && event.type !== "leave") return fail(429, "limited");
    const facts = factsOf(loaded);
    // They are here: this is their request, whatever the row says yet.
    if (event.type === "sit") facts.members = { ...facts.members, [event.memberId]: { seenAt: loaded.nowMs, busy: false } };
    const { state, started, reason } = reduceNight(loaded.night.state, event, facts);
    if (reason === "no_change" || (reason === "over" && event.type === "tick")) return { ok: true, loaded, memberId };
    if (reason) return fail(REJECT_STATUS[reason] ?? 409, reason);

    const games = started.length ? await makeGames(input.nightId, state, started, facts) : [];
    if (!games) return fail(409, "no_boards");
    const outcome = await commitNight({
      nightId: input.nightId, expectedVersion: loaded.night.state.version, state, result: state.result, games,
      member: event.type === "tick" || event.type === "name" || !input.userId ? null : { op: event.type, member_id: event.memberId, user_id: input.userId },
    });
    switch (outcome) {
      case "committed": {
        // A new player isn't among the people read before they sat down.
        const told = (event.type === "sit" ? await loadNight(input.nightId, null) : null) ?? { ...loaded, night: { ...loaded.night, state } };
        await tellEveryone(told);
        return { ok: true, loaded: told, memberId };
      }
      case "in_another_game":
        // Theirs, if they're sitting down. Otherwise somebody else's since we looked, and the next look leaves them out.
        if (event.type === "sit" && (!games.length || attempt > 1)) return fail(409, "in_another_game");
        continue;
      case "conflict":
      case "code_taken":
      case "stale_member":
        continue;
      case "over":
        return event.type === "tick" ? { ok: true, loaded, memberId } : fail(409, "over");
      case "not_found":
        return fail(404, "no_night");
      case "user_not_found":
        return fail(403, "no_profile");
      case "wrong_venue":
        return fail(403, "wrong_venue");
      default:
        return fail(409, outcome);
    }
  }
  return fail(503, "busy");
};

/** Ends games nobody has been in for a while. Their phones would do it; these have none left. */
const closeDeadGames = async ({ nowMs, night }: LoadedNight): Promise<boolean> => {
  const dead = night.games.filter((g) => !g.ended && nowMs - g.seenAt > NIGHT.deadGameMs);
  for (const game of dead) await closeIfDeserted(game.id);
  return dead.length > 0;
};

/** What the server does on its own account when a night is looked at: close what is dead, start or end what is due. */
const tickNight = async (nightId: string, userId: string | null): Promise<Applied> => {
  const applied = await apply({ nightId, userId, event: (id) => (userId && !id ? fail(403, "not_in_night") : { type: "tick" }) });
  if (!applied.ok || applied.loaded.night.state.phase !== "playing" || !(await closeDeadGames(applied.loaded))) return applied;
  const again = await apply({ nightId, userId: null, event: () => ({ type: "tick" }) });
  return again.ok ? { ...again, memberId: applied.memberId } : again;
};

// ---------------------------------------------------------------------------------------------------------------------
// Routes

const here = async (userId: string): Promise<NightsHere | NightFailure> => {
  const found = await readNightsHere(userId);
  if (!found) return fail(403, "no_profile");
  return areNightsOpenAt(found) ? found : fail(404, "not_available");
};

const sitsIn = (night: StoredNight): boolean => night.state.members.some((m) => m.id === night.memberId && !m.left);

/**
 * The night a player is in, or else the one whose doors are open here. An evening with no night under way is offered only
 * while a first round could still start (D141): later, nothing could begin, so a latecomer isn't seated in a night that
 * would end at once. One under way stays open to latecomers until its calendar block ends.
 */
const nightFor = (found: NightsHere): { night: StoredNight | null; open: ReturnType<typeof eveningsAt>["open"]; next: ReturnType<typeof eveningsAt>["next"] } => {
  const { open, next } = eveningsAt(found.schedules, found.nowMs, found.done);
  const underWay = found.nights.find((n) => n.scheduleId === open?.scheduleId && n.date === open.date) ?? null;
  const night = found.nights.find(sitsIn) ?? underWay;
  const startable = open && (underWay || found.nowMs < open.startsAt + NIGHT.firstRoundWithinMinutes * 60_000) ? open : null;
  return { night, open: startable, next };
};

/** What the first screen asks. Marks nobody present and opens nothing. */
export const viewNights = async (userId: string): Promise<NightAnswer> => {
  const found = await here(userId);
  if ("ok" in found) return found;
  const { night, open, next } = nightFor(found);
  if (night) {
    const loaded: LoadedNight = { nowMs: found.nowMs, hidden: found.hidden, limited: false, night };
    return { ok: true, body: payloadOf(loaded, night.memberId) };
  }
  const soon = next && next.startsAt - found.nowMs <= NEXT_WITHIN_MS ? { startsAt: next.startsAt, timezone: next.timezone } : null;
  // Doors open, nobody in yet: a room with no teams.
  const empty = open && openNight({ seed: 0, startsAt: open.startsAt, endsAt: open.endsAt, nowMs: found.nowMs });
  return {
    ok: true,
    body: { ok: true, night: empty ? nightView("", empty, [], found.nowMs) : null, next: open ? null : soon, me: null, channel: null, serverNowMs: found.nowMs },
  };
};

/** Sits down on a team, or on a new one. The first to do so opens the night. */
export const sitDown = async (userId: string, team: string | null): Promise<NightAnswer> => {
  const found = await here(userId);
  if ("ok" in found) return found;
  await requirePresence(userId, found.venueId);
  const { night, open } = nightFor(found);
  let nightId = night?.id ?? null;
  if (!nightId && open) {
    nightId = await openNightRow({
      nightId: randomUUID(), scheduleId: open.scheduleId, date: open.date, startsAt: open.startsAt, endsAt: open.endsAt, channelKey: newKey(),
      state: openNight({ seed: randomInt(2 ** 32), startsAt: open.startsAt, endsAt: open.endsAt, nowMs: found.nowMs }),
    });
  }
  if (!nightId) return fail(404, "no_night");

  const newId = newSeatId();
  let memberId = newId;
  const sit = (): Promise<Applied> =>
    apply({
      nightId, userId,
      event: (existing) => {
        memberId = existing ?? newId;
        return { type: "sit", memberId, team };
      },
    });
  let sat = await sit();
  // Two taps at once: the other one got the place, so this one goes to it.
  if (!sat.ok && sat.code === "already_seated") sat = await sit();
  if (!sat.ok && sat.code === "in_another_game") {
    const { mine } = (await readLobbies(userId, { lobbyMs: RULES.staleLobbyAfterMs, awayMs: RULES.awayAfterMs })) ?? { mine: null };
    // One everybody has left isn't held against them.
    if (mine && !(await closeIfDeserted(mine.id))) return fail(409, "in_another_game", { gameId: mine.id, code: mine.code });
    sat = await sit();
  }
  return sat.ok ? { ok: true, body: payloadOf(sat.loaded, memberId) } : sat;
};

/** Walking out must always work, wherever the player is by then. */
export const leaveNight = async (userId: string, nightId: string): Promise<NightAnswer> => {
  const applied = await apply({ nightId, userId, event: (id) => (id ? { type: "leave", memberId: id } : fail(403, "not_in_night")) });
  return applied.ok ? { ok: true, body: payloadOf(applied.loaded, null) } : applied;
};

/**
 * Names the player's team (D144): its first member, until its first game starts. The word lists here, the rest the rules'.
 * One write a team, through the night's own commit; no AI call.
 */
export const nameNightTeam = async (userId: string, nightId: string, text: string): Promise<NightAnswer> => {
  const cleaned = cleanTeamName(text);
  if (!cleaned.ok) return cleaned.reason === "blocked" ? fail(409, "blocked") : fail(400, cleaned.reason === "empty" ? "empty" : "bad_event");
  const applied = await apply({
    nightId, userId, present: true,
    event: (id) => (id ? { type: "name", memberId: id, name: cleaned.name } : fail(403, "not_in_night")),
  });
  return applied.ok ? { ok: true, body: payloadOf(applied.loaded, applied.memberId) } : applied;
};

/** A heartbeat, and the only thing that moves a night on: whatever is due happens on somebody's request. */
export const tick = async (userId: string, nightId: string): Promise<NightAnswer> => {
  const applied = await tickNight(nightId, userId);
  return applied.ok ? { ok: true, body: payloadOf(applied.loaded, applied.memberId) } : applied;
};

/** A night that couldn't be ended. `venueId` null: not even its bar could be read. */
export type UnsettledNight = { nightId: string; venueId: string | null; message: string };

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/**
 * For Phase 14's sweep: nights nobody's phone closed. It ends them by the same rules, and starts nothing. One that can't
 * be ended is reported with its bar and the rest go on (F23); it is tried again next run.
 */
export const settleDueNights = async (limit = 20): Promise<{ due: number; settled: number; failed: UnsettledNight[] }> => {
  const due = await readDueNights(NIGHT.overdueMinutes, limit);
  let settled = 0;
  const failed: UnsettledNight[] = [];
  for (const nightId of due) {
    try {
      const applied = await tickNight(nightId, null);
      if (applied.ok && applied.loaded.night.state.phase === "over") settled += 1;
      // Gone since it was listed: nothing left to end.
      else if (!applied.ok && applied.code !== "no_night") failed.push({ nightId, venueId: await venueOf(nightId), message: applied.code });
    } catch (error) {
      failed.push({ nightId, venueId: await venueOf(nightId), message: messageOf(error) });
    }
  }
  for (const night of failed) console.error("[NightPrize] settle-failed", night);
  // These come first every run: as many as the run takes would hold up every newer night.
  if (failed.length > 0 && failed.length >= limit) console.error("[NightPrize] settle-stuck", { failed: failed.length, limit });
  return { due: due.length, settled, failed };
};

/** One more read, only for a night that couldn't be ended. */
const venueOf = async (nightId: string): Promise<string | null> =>
  (await loadNight(nightId, null).catch(() => null))?.night.venueId ?? null;
