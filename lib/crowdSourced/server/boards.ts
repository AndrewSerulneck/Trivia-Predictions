import "server-only";

import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { boardChanges, type PublishedBoard } from "@/lib/crowdSourced/content/boards";
import { checkContent } from "@/lib/crowdSourced/content/contentLine";
import type { FoundWordings, RoundRule } from "@/lib/crowdSourced/content/refresh";
import { isPlayableBoard } from "@/lib/crowdSourced/scoring";
import { rpc } from "@/lib/crowdSourced/server/store";

// Rounds → crowd_sourced_boards, for scripts/crowd-sourced-build-boards.cjs --import and the daily update (refresh.ts).

/** Why a board can't be imported. The file is checked again because it can be edited by hand. */
export const boardProblems = (boards: readonly PublishedBoard[]): string[] => [
  ...boards.filter((b) => !isPlayableBoard(b)).map((b) => `${b.id}: not playable`),
  ...boards
    .filter((b) => [b.question, ...b.answers.flatMap((a) => [a.label, ...a.aliases])].some((t) => checkContent(t) === "blocked"))
    .map((b) => `${b.id}: fails the word list`),
  ...boards.filter((b, i) => boards.findIndex((x) => x.id === b.id) !== i).map((b) => `${b.id}: listed twice`),
];

// One key order on both sides: Postgres doesn't keep the file's.
const plain = (b: PublishedBoard): PublishedBoard => ({
  id: b.id, question: b.question, style: b.style, topic: b.topic, people: b.people,
  answers: b.answers.map((a) => ({ id: a.id, label: a.label, aliases: [...a.aliases], people: a.people })),
  sources: b.sources ?? "",
});

const db = (): NonNullable<typeof supabaseAdmin> => {
  if (!supabaseAdmin) throw new Error("Supabase isn't configured. Run it through npm run crowd-sourced:import.");
  return supabaseAdmin;
};

/** The rounds in the game now, switched-off questions' included. */
export const readBoards = async (): Promise<PublishedBoard[]> => {
  const { data, error } = await db()
    .from("crowd_sourced_boards")
    .select("id, question, style, topic, people, answers, sources")
    .eq("active", true);
  if (error) throw new Error(`Couldn't read the boards: ${error.message}`);
  return (data as PublishedBoard[]).map(plain);
};

export const importDiff = async (boards: readonly PublishedBoard[]): Promise<ReturnType<typeof boardChanges>> =>
  boardChanges(await readBoards(), boards.map(plain));

export const importBoards = async (boards: readonly PublishedBoard[]): Promise<{ saved: number; switched_off: number }> => {
  const { data, error } = await db().rpc("crowd_sourced_import_boards", { p_boards: boards.map(plain) });
  if (error) throw new Error(`Nothing was imported: ${error.message}`);
  return data as { saved: number; switched_off: number };
};

// ── The daily update's rules (D152; 20261222*_crowd_sourced_round_rules.sql) ─────────────────────────────────────────

export const readRoundRules = async (): Promise<Record<string, { rule: RoundRule; found: FoundWordings }>> =>
  (await rpc<Record<string, { rule: RoundRule; found: FoundWordings }> | null>("crowd_sourced_rules_read", {})) ?? {};

/** The whole approved set: a question left out is no longer updated. */
export const saveRoundRules = (rules: Readonly<Record<string, RoundRule>>): Promise<number> =>
  rpc<number>("crowd_sourced_rules_save", { p_rules: rules });

export const saveFound = (found: Readonly<Record<string, FoundWordings>>): Promise<number> =>
  rpc<number>("crowd_sourced_found_save", { p_found: found });
