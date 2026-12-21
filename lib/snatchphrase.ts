import "server-only";

// Snatchphrase engine, server side (docs/snatchphrase-plan.md Phase 2). The lifecycle itself runs in the database
// (snatchphrase_drive, migration 20261207150621) on the database's clock, one step per call, under a per-room lock; this
// module calls it, broadcasts exactly the events that call won, and pays any overdue solve.
//
// Who may call what (D1, the sleep rule):
//   driveSnatchphrase — ONLY the open game page: GET /api/snatchphrase/state without peek, POST /api/snatchphrase/kick.
//   peekSnatchphrase  — everyone else (TV, venue home, a player not at the bar). Never creates or starts anything.
// A room is one venue at launch (D13); `roomId` is the venue id.

import { broadcastSnatchphrase } from "@/lib/snatchphraseBroadcast";
import {
  lettersRevealedPayload,
  matchCompletePayload,
  parseSnatchphraseSnapshot,
  puzzleEndedPayload,
  puzzleStartedPayload,
  type SnatchphraseSnapshot,
} from "@/lib/snatchphrasePublic";
import { MAX_LETTERS } from "@/lib/snatchphraseShared";
import { countSnatchphrase } from "@/lib/snatchphraseUsageCounter";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/** A snapshot plus when (on this server's clock) the database answered, for the reply's serverNowMs. */
export type SnatchphraseRead = { snapshot: SnatchphraseSnapshot; readAtMs: number };

/** The server's clock (aligned to the database's) as a reply leaves. */
export const serverNowMs = (read: SnatchphraseRead, nowMs: number = Date.now()): number =>
  read.snapshot.nowMs + Math.max(0, nowMs - read.readAtMs);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID_RE.test(value);

const admin = () => {
  if (!supabaseAdmin) throw new Error("Supabase admin client is not configured.");
  return supabaseAdmin;
};

/** A uniform random integer in [0, n), from crypto (rejection sampling, so no modulo bias). */
const randomBelow = (n: number): number => {
  const limit = Math.floor(0x1_0000_0000 / n) * n;
  const buffer = new Uint32Array(1);
  for (;;) {
    globalThis.crypto.getRandomValues(buffer);
    if (buffer[0] < limit) return buffer[0] % n;
  }
};

/**
 * A crypto-random permutation of 0 … MAX_LETTERS − 1 (Fisher–Yates). The driver keeps the entries below a new puzzle's
 * letter count, in order, as that puzzle's reveal order. `pick` is a test seam.
 */
export const randomShuffle = (pick: (n: number) => number = randomBelow): number[] => {
  const order = Array.from({ length: MAX_LETTERS }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = pick(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
};

export type SnatchphraseDriveEvent =
  | { type: "match_abandoned"; matchId: string }
  | { type: "match_started"; matchId: string }
  | { type: "puzzle_started"; puzzleId: string }
  | { type: "letters_revealed"; puzzleId: string; step: number }
  | { type: "puzzle_ended"; puzzleId: string }
  | { type: "match_complete"; matchId: string };

const parseEvents = (raw: unknown): SnatchphraseDriveEvent[] => {
  if (!Array.isArray(raw)) return [];
  const events: SnatchphraseDriveEvent[] = [];
  for (const item of raw) {
    if (typeof item !== "object" || item === null) continue;
    const e = item as Record<string, unknown>;
    const matchId = String(e.match_id ?? "");
    const puzzleId = String(e.puzzle_id ?? "");
    if (e.type === "match_abandoned" || e.type === "match_started" || e.type === "match_complete") {
      events.push({ type: e.type, matchId });
    } else if (e.type === "puzzle_started" || e.type === "puzzle_ended") {
      events.push({ type: e.type, puzzleId });
    } else if (e.type === "letters_revealed") {
      events.push({ type: e.type, puzzleId, step: Number(e.step) });
    }
  }
  return events;
};

/**
 * Broadcasts each event this drive won, in order. The payload builders return null for anything the snapshot doesn't
 * support (e.g. a match_complete whose standings are already over because the same call started the next match), and
 * those are skipped. match_abandoned / match_started are internal.
 */
const broadcastEvents = async (roomId: string, read: SnatchphraseRead, events: SnatchphraseDriveEvent[]): Promise<void> => {
  const { snapshot } = read;
  for (const event of events) {
    if (event.type === "puzzle_started") {
      const payload = puzzleStartedPayload(snapshot, event.puzzleId, serverNowMs(read));
      if (payload) await broadcastSnatchphrase(roomId, "puzzle_started", payload);
    } else if (event.type === "letters_revealed") {
      const payload = lettersRevealedPayload(snapshot, event.puzzleId, event.step);
      if (payload) await broadcastSnatchphrase(roomId, "letters_revealed", payload);
    } else if (event.type === "puzzle_ended") {
      const payload = puzzleEndedPayload(snapshot, event.puzzleId);
      if (payload) await broadcastSnatchphrase(roomId, "puzzle_ended", payload);
    } else if (event.type === "match_complete") {
      const payload = matchCompletePayload(snapshot, event.matchId);
      if (payload) await broadcastSnatchphrase(roomId, "match_complete", payload);
    } else if (event.type === "match_abandoned") {
      console.info("[snatchphrase] match-abandoned", { matchId: event.matchId });
    }
  }
};

/**
 * Pays a solve whose payment didn't happen (the guess request died between solve and credit). Pays base points: the
 * Prize campaign multiplier is skipped on this rare path, because applyChallengeCampaignPoints isn't idempotent and
 * may already have run. snatchphrase_credit_points pays at most once however many drives race here.
 */
const repairCredits = async (roomId: string, raw: unknown): Promise<void> => {
  if (!Array.isArray(raw)) return;
  for (const item of raw) {
    const puzzleId = String((item as Record<string, unknown> | null)?.puzzle_id ?? "");
    const basePoints = Number((item as Record<string, unknown> | null)?.base_points ?? 0);
    if (!isUuid(puzzleId)) continue;
    const { data, error } = await admin().rpc("snatchphrase_credit_points", {
      p_puzzle_id: puzzleId,
      p_final_points: Math.max(0, Math.min(1000, Math.round(basePoints))),
    });
    countSnatchphrase("creditRepair", roomId);
    if (error) {
      countSnatchphrase("errors", roomId);
      console.error("[snatchphrase] credit-repair-failed", { puzzleId, message: error.message });
    } else {
      console.warn("[snatchphrase] credit-repair", { puzzleId, outcome: (data as { outcome?: string } | null)?.outcome });
    }
  }
};

let emptyBankLogged = false;

export type SnatchphraseDriveResult =
  | { ok: true; read: SnatchphraseRead; events: SnatchphraseDriveEvent[]; emptyBank: boolean }
  | { ok: false; error: "not_found" };

/**
 * Moves the room's game along (start a match, reveal letters, end a puzzle, start the next, finish the match), on the
 * database's clock. At most one step per call; safe to call from any number of phones at once. Broadcasts what this
 * call changed and nothing else. `viewerUserId` only shapes the snapshot's viewer fields.
 */
export const driveSnatchphrase = async (roomId: string, viewerUserId: string | null): Promise<SnatchphraseDriveResult> => {
  const { data, error } = await admin().rpc("snatchphrase_drive", {
    p_venue_id: roomId,
    p_user_id: isUuid(viewerUserId) ? viewerUserId : null,
    p_shuffle: randomShuffle(),
  });
  const readAtMs = Date.now();
  if (error) {
    countSnatchphrase("errors", roomId);
    throw new Error(error.message || "snatchphrase_drive failed");
  }
  const raw = (data ?? {}) as Record<string, unknown>;
  if (raw.error === "not_found") return { ok: false, error: "not_found" };
  const read: SnatchphraseRead = { snapshot: parseSnatchphraseSnapshot(raw), readAtMs };
  const emptyBank = raw.error === "empty_bank";
  if (emptyBank && !emptyBankLogged) {
    emptyBankLogged = true;
    console.error("[snatchphrase] empty-bank: no active puzzles; nothing can start. Run npm run snatchphrase:sync.");
  }
  const events = parseEvents(raw.events);
  await broadcastEvents(roomId, read, events);
  await repairCredits(roomId, raw.repair);
  return { ok: true, read, events, emptyBank };
};

/** The room as it stands, read only. Never creates, starts, advances or broadcasts anything. */
export const peekSnatchphrase = async (roomId: string, viewerUserId: string | null): Promise<SnatchphraseRead> => {
  const { data, error } = await admin().rpc("snatchphrase_peek", {
    p_venue_id: roomId,
    p_user_id: isUuid(viewerUserId) ? viewerUserId : null,
  });
  const readAtMs = Date.now();
  if (error) {
    countSnatchphrase("errors", roomId);
    throw new Error(error.message || "snatchphrase_peek failed");
  }
  return { snapshot: parseSnatchphraseSnapshot(data), readAtMs };
};
