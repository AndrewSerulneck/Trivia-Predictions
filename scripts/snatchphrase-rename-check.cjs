#!/usr/bin/env node
// READ-ONLY production check for the Catchphrase → Snatchphrase rename (docs/snatchphrase-rename-plan.md Phase 1).
// Counts rows under the old and the new names, and calls both peek RPCs (look-only; they write nothing):
//   npm run snatchphrase:rename-check
// Run before and after the migration; the handoff records both outputs. Never writes.
const OLD = "catchphrase";
const NEW = "snatchphrase";
const TABLES = ["bank", "matches", "puzzles", "puzzle_secrets", "attempts"];
const HISTORY = ["analytics_hourly_venue_game_rollups_history", "analytics_daily_geographic_rollups_history"];

const main = async () => {
  const url = String(process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");
  const { createClient } = require("@supabase/supabase-js");
  const supabase = createClient(url, key, { auth: { persistSession: false } });

  const count = async (table, filter) => {
    let query = supabase.from(table).select("*", { count: "exact", head: true });
    if (filter) query = filter(query);
    const { count: n, error } = await query;
    return error || n === null ? `missing (${error?.code ?? "no count"})` : n;
  };

  const out = {};
  for (const name of [OLD, NEW]) {
    for (const table of TABLES) out[`${name}_${table}`] = await count(`${name}_${table}`);
    out[`${name}_bank active`] = await count(`${name}_bank`, (q) => q.eq("status", "active"));
    out[`game_sessions game_type='${name}'`] = await count("game_sessions", (q) => q.eq("game_type", name));
    out[`challenge_campaigns game_types ∋ '${name}'`] = await count("challenge_campaigns", (q) =>
      q.contains("game_types", [name]),
    );
    out[`challenge_campaigns reward_definition_id='${name}_challenge'`] = await count("challenge_campaigns", (q) =>
      q.eq("reward_definition_id", `${name}_challenge`),
    );
    for (const table of HISTORY) out[`${table} game_type='${name}'`] = await count(table, (q) => q.eq("game_type", name));
  }

  const { data: venue } = await supabase.from("venues").select("id").limit(1).single();
  for (const name of [OLD, NEW]) {
    const { data, error } = await supabase.rpc(`${name}_peek`, { p_venue_id: venue?.id ?? "", p_user_id: null });
    out[`${name}_peek`] = error
      ? `error (${error.code ?? error.message})`
      : `ok: keys ${Object.keys(data ?? {}).sort().join(",")}; puzzles ${Array.isArray(data?.puzzles) ? data.puzzles.length : "?"}`;
  }

  for (const [label, value] of Object.entries(out)) console.log(`${label}: ${value}`);
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
