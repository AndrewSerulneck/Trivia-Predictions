import "server-only";

import { supabaseAdmin } from "@/lib/supabaseAdmin";

// What the survey question admin reads from the game's boards (docs/crowd-sourced-plan.md Phase 11;
// docs/crowd-survey-question-admin-plan.md). No player, venue or game is in any of it.

const db = (): NonNullable<typeof supabaseAdmin> => {
  if (!supabaseAdmin) throw new Error("Supabase isn't configured.");
  return supabaseAdmin;
};

const ok = <T>({ data, error }: { data: T; error: { message: string } | null }): T => {
  if (error) throw new Error(error.message);
  return data;
};

/**
 * Which of these questions are rounds in the game now, counted from at least `people` people (the survey panel). The
 * game's own rule: an active round whose survey question isn't switched off (D131, `crowd_sourced_playable_boards`).
 */
export const countRoundsInGame = async (ids: readonly string[], people: number): Promise<Set<string>> => {
  const found = new Set<string>();
  for (let i = 0; i < ids.length; i += 200) {
    const rows = ok(
      await db().from("crowd_sourced_playable_boards").select("id").gte("people", people).in("id", ids.slice(i, i + 200)),
    ) as { id: string }[];
    for (const row of rows) found.add(row.id);
  }
  return found;
};

export type AdminResult<T> = { ok: true; value: T } | { ok: false; status: number; error: string };
