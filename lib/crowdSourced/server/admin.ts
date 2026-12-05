import "server-only";

import type { AdminVerdict, CrowdSourcedAdminOverview } from "@/lib/crowdSourced/admin";
import { AI_JUDGE } from "@/lib/crowdSourced/aiJudge";
import { isCrowdSourcedAiJudgeOff, isCrowdSourcedEnabled, isCrowdSourcedRehearsalEnabled } from "@/lib/crowdSourced/flags";
import { boardHash } from "@/lib/crowdSourced/judge";
import { boardAnswers } from "@/lib/crowdSourced/scoring";
import type { Board } from "@/lib/crowdSourced/types";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// The admin panel's reads, and the one thing it can change: what a stored verdict says (docs/crowd-sourced-plan.md
// Phase 11). Read when an admin opens the panel, never on a timer. No player, venue or game is in any of it.

const VERDICTS_SHOWN = 200;
const VERDICTS_READ = 500;
/** `model` of a verdict a person decided. */
const CORRECTED = "admin";
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

interface VerdictRow {
  board_id: string; board_hash: string; text_hash: string; answer_text: string; kind: "match" | "none";
  answer_id: string | null; model: string; created_at: string;
}

const db = (): NonNullable<typeof supabaseAdmin> => {
  if (!supabaseAdmin) throw new Error("Supabase isn't configured.");
  return supabaseAdmin;
};

const ok = <T>({ data, error }: { data: T; error: { message: string } | null }): T => {
  if (error) throw new Error(error.message);
  return data;
};

const readOverview = async (nowMs: number): Promise<CrowdSourcedAdminOverview> => {
  const games = () => db().from("crowd_sourced_games").select("id", { count: "exact", head: true });
  const [boardRows, verdictRows, day, live, week] = await Promise.all([
    db().from("crowd_sourced_boards").select("id, question, style, topic, people, answers").eq("active", true),
    db()
      .from("crowd_sourced_verdicts")
      .select("board_id, board_hash, text_hash, answer_text, kind, answer_id, model, created_at")
      .neq("kind", "unsafe")
      .order("created_at", { ascending: false })
      .limit(VERDICTS_READ),
    db().from("crowd_sourced_ai_days").select("spent_micros").eq("day", new Date(nowMs).toISOString().slice(0, 10)).maybeSingle(),
    games().is("ended_at", null),
    games().gte("started_at", new Date(nowMs - WEEK_MS).toISOString()),
  ]);
  ok(live);
  ok(week);
  const boards = new Map((ok(boardRows) as Board[]).map((board) => [board.id, { board, hash: boardHash(board) }]));
  const verdicts = (ok(verdictRows) as VerdictRow[])
    .flatMap((row): AdminVerdict[] => {
      const known = boards.get(row.board_id);
      if (!known || known.hash !== row.board_hash) return [];
      return [{
        boardId: row.board_id, boardHash: row.board_hash, textHash: row.text_hash, question: known.board.question,
        text: row.answer_text, answerId: row.answer_id, corrected: row.model === CORRECTED, at: row.created_at,
      }];
    })
    .slice(0, VERDICTS_SHOWN);
  return {
    enabled: isCrowdSourcedEnabled(),
    rehearsal: isCrowdSourcedRehearsalEnabled(),
    aiOff: isCrowdSourcedAiJudgeOff(),
    boards: boards.size,
    live: live.count ?? 0,
    week: week.count ?? 0,
    spentTodayMicros: Number((ok(day) as { spent_micros: number } | null)?.spent_micros ?? 0),
    capMicros: AI_JUDGE.dailyCapMicros,
    verdicts,
    answers: Object.fromEntries(
      [...new Set(verdicts.map((v) => v.boardId))].map((id) => [
        id, boardAnswers(boards.get(id)!.board).map((a) => ({ id: a.id, label: a.label })),
      ]),
    ),
  };
};

/** Which of these questions are rounds in the game now, counted from at least `people` people (the survey panel). */
export const countRoundsInGame = async (ids: readonly string[], people: number): Promise<Set<string>> => {
  const found = new Set<string>();
  for (let i = 0; i < ids.length; i += 200) {
    const rows = ok(
      await db().from("crowd_sourced_boards").select("id").eq("active", true).gte("people", people).in("id", ids.slice(i, i + 200)),
    ) as { id: string }[];
    for (const row of rows) found.add(row.id);
  }
  return found;
};

export type AdminResult<T> = { ok: true; value: T } | { ok: false; status: number; error: string };

const guarded = async <T>(work: () => Promise<AdminResult<T>>): Promise<AdminResult<T>> => {
  try {
    return await work();
  } catch (error) {
    console.error("[CrowdSourced] admin-failed", { message: error instanceof Error ? error.message : String(error) });
    return { ok: false, status: 500, error: "Couldn’t reach the database." };
  }
};

export const getCrowdSourcedOverview = (nowMs = Date.now()): Promise<AdminResult<CrowdSourcedAdminOverview>> =>
  guarded(async () => ({ ok: true, value: await readOverview(nowMs) }));

export interface Correction {
  boardId: string;
  boardHash: string;
  textHash: string;
  answerId: string | null;
}

const id = (value: unknown): string | null => (typeof value === "string" && /^[\w-]{1,64}$/.test(value) ? value : null);

export const parseCorrection = (body: unknown): Correction | null => {
  const raw = (body ?? {}) as Record<string, unknown>;
  const [boardId, boardHash_, textHash] = [id(raw.boardId), id(raw.boardHash), id(raw.textHash)];
  const answerId = raw.answerId === null ? null : id(raw.answerId);
  if (!boardId || !boardHash_ || !textHash || (raw.answerId !== null && !answerId)) return null;
  return { boardId, boardHash: boardHash_, textHash, answerId };
};

/** From the next time it is judged, the same answer to the same question gets this verdict. Nothing already judged changes. */
export const correctVerdict = (change: Correction, actor: string): Promise<AdminResult<null>> =>
  guarded(async () => {
    const board = ok(
      await db().from("crowd_sourced_boards").select("id, question, style, topic, people, answers")
        .eq("id", change.boardId).eq("active", true).maybeSingle(),
    ) as Board | null;
    if (!board || boardHash(board) !== change.boardHash) {
      return { ok: false, status: 409, error: "That question has changed. Reload." };
    }
    if (change.answerId !== null && !boardAnswers(board).some((a) => a.id === change.answerId)) {
      return { ok: false, status: 400, error: "That isn’t one of its answers." };
    }
    const changed = ok(
      await db()
        .from("crowd_sourced_verdicts")
        .update({ kind: change.answerId ? "match" : "none", answer_id: change.answerId, model: CORRECTED })
        .eq("board_id", change.boardId).eq("board_hash", change.boardHash).eq("text_hash", change.textHash)
        .neq("kind", "unsafe")
        .select("text_hash"),
    ) as unknown[];
    if (!changed.length) return { ok: false, status: 404, error: "No such verdict." };
    console.info("[CrowdSourced] verdict-corrected", { actor, ...change });
    return { ok: true, value: null };
  });
