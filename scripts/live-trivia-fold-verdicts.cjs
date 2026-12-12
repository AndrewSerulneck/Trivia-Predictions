#!/usr/bin/env node
/**
 * Live Trivia: second check of the judge's "correct" rulings (docs/admin-simplification-plan.md Phase 13 step 2, D14).
 *
 *   npm run live-trivia:fold-verdicts            free: what is waiting, and this week's share of answers the AI judged
 *   npm run live-trivia:fold-verdicts -- --run   paid: the second check (Trivia Nightly runs this before Live Publish)
 *
 * Each "correct" AI ruling not checked yet goes to an independent second check (Phase 11's confirm prompt, against
 * this checkout's canonical key). agree -> the next Live Publish adds it to the key (lib/liveTriviaVerdictFold.ts);
 * disagree -> Question Review → Answers, for Andrew. A ruling whose question is gone or reworded is held (cache only).
 * "Incorrect" rulings are never checked: they stay as the cache. Hard stop $0.25 a run; one llm_usage_logs row a run
 * (feature live_answer_fold). The prompt carries the question, its key and the typed answer: never a player or venue.
 */
const fs = require("node:fs");
const path = require("node:path");
const { ANSWER_AUDIT, CONFIRM_SCHEMA, auditItems, confirmPrompt, readConfirmations } = require("@/lib/liveTriviaAnswerAudit");
const { liveVerdictKeyHash } = require("@/lib/liveTriviaGradingLadder");
const { callJson, claimFor, jsonOf } = require("@/lib/openai/responses.cjs");
const ledger = require("@/lib/openai/ledger.cjs");

const ROOT = path.join(__dirname, "..");
const DIR = path.join(ROOT, "data", "live-trivia", "categories");
const TABLE = "live_trivia_answer_verdicts";
const CAP_DOLLARS = 0.25;
const LIMIT = 200;
const MAX_OUTPUT_TOKENS = 2_000;
const DAY_MS = 86_400_000;

const parseArgs = (argv) => {
  const args = { run: false };
  for (const raw of argv) {
    if (raw === "--run") args.run = true;
    else throw new Error(`Unknown option: ${raw}`);
  }
  return args;
};

const readItems = () => auditItems(fs.readdirSync(DIR).filter((f) => f.endsWith(".json")).sort()
  .map((file) => ({ file, json: JSON.parse(fs.readFileSync(path.join(DIR, file), "utf8")) })));

const clientFor = () => {
  const { createClient } = require("@supabase/supabase-js");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase env isn't set.");
  return createClient(url, key, { auth: { persistSession: false } });
};

const must = async (promise, what) => {
  const { data, error, count } = await promise;
  if (error) throw new Error(`${what}: ${error.code ?? error.message ?? "error"}`);
  return count ?? data;
};

const byKey = (query, row) => query.eq("question_slug", row.question_slug).eq("key_hash", row.key_hash)
  .eq("normalized_answer", row.normalized_answer).eq("prompt_version", row.prompt_version);

const chunk = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

/** Step 4 of the plan: of the last 7 days' Live answers, how many needed a new AI ruling. */
const weeklyShare = async (client, now = Date.now()) => {
  const since = new Date(now - 7 * DAY_MS).toISOString();
  const answers = await must(client.from("live_showdown_answers").select("id", { count: "exact", head: true }).gte("answered_at", since), "answers count");
  const judged = await must(client.from(TABLE).select("question_slug", { count: "exact", head: true }).not("model", "is", null).gte("created_at", since), "rulings count");
  const share = answers ? (100 * judged) / answers : 0;
  console.log(`Last 7 days: ${judged} AI rulings for ${answers} Live answers (${share.toFixed(1)}%). Recommend the judge off after 4 weeks under 1%.`);
};

const main = async () => {
  const args = parseArgs(process.argv.slice(2));
  const client = clientFor();
  const rows = await must(client.from(TABLE).select("question_slug, key_hash, normalized_answer, prompt_version")
    .eq("verdict", "correct").eq("source", "ai").is("second_check", null).is("fold", null)
    .order("created_at", { ascending: true }).limit(LIMIT), "rulings read");
  const items = new Map(readItems().map((item) => [item.slug, item]));
  const pairs = [];
  const stale = [];
  for (const row of rows ?? []) {
    const item = items.get(row.question_slug);
    if (!item || liveVerdictKeyHash(item.question, item.answers[0] ?? "") !== row.key_hash) stale.push(row);
    else pairs.push({ row, item, form: row.normalized_answer });
  }
  console.log(`${pairs.length} rulings to check; ${stale.length} on a question that is gone or reworded.`);
  await weeklyShare(client);
  if (!args.run) { console.log("Nothing sent. Add --run to check."); return; }

  for (const row of stale) {
    await must(byKey(client.from(TABLE).update({ fold: "held", folded_at: new Date().toISOString() }), row).is("fold", null), "hold");
  }

  const apiKey = (process.env.OPENAI_API_KEY ?? "").trim().replace(/^"+|"+$/g, "");
  if (pairs.length && !apiKey) throw new Error("OPENAI_API_KEY isn't set.");
  const run = { calls: 0, inputTokens: 0, outputTokens: 0, reasoningTokens: 0, dollars: 0 };
  const counts = { agree: 0, disagree: 0, unchecked: 0 };
  let committed = 0;
  for (const batch of chunk(pairs, ANSWER_AUDIT.batchSize)) {
    const prompt = confirmPrompt(batch);
    const claim = claimFor({ model: ANSWER_AUDIT.model, prompt, maxOutputTokens: MAX_OUTPUT_TOKENS }).dollars;
    if (committed + claim > CAP_DOLLARS) { counts.unchecked += batch.length; console.log(`STOPPED at the $${CAP_DOLLARS} cap.`); continue; }
    let read = null;
    try {
      const reply = await callJson({ model: ANSWER_AUDIT.model, apiKey, prompt, schema: CONFIRM_SCHEMA, name: "fold_confirm", maxOutputTokens: MAX_OUTPUT_TOKENS, timeoutMs: 120_000 });
      const u = reply.usage;
      committed += u.dollars;
      Object.assign(run, { calls: run.calls + 1, inputTokens: run.inputTokens + u.inputTokens, outputTokens: run.outputTokens + u.outputTokens,
        reasoningTokens: run.reasoningTokens + u.reasoningTokens, dollars: run.dollars + u.dollars });
      read = readConfirmations(jsonOf(reply, "fold_confirm"), batch.length);
    } catch (error) {
      // A timeout may still be billed: count its reservation as spent.
      if (/network-or-timeout/.test(error.message)) committed += claim;
      console.log(`  call failed: ${error.message}`);
    }
    for (const [i, { row }] of batch.entries()) {
      const accept = read?.get(i);
      if (accept === undefined) { counts.unchecked++; continue; }
      await must(byKey(client.from(TABLE).update({ second_check: accept ? "agree" : "disagree" }), row).is("second_check", null), "second check");
      counts[accept ? "agree" : "disagree"]++;
    }
  }
  if (run.calls) await ledger.recordUsage(client, { feature: "live_answer_fold", byModel: { [ANSWER_AUDIT.model]: run }, metadata: { phase: "admin-simplification 13" } });
  console.log(`Agree ${counts.agree} (fold at the next Publish), disagree ${counts.disagree} (Question Review → Answers), unchecked ${counts.unchecked}, held ${stale.length}. $${run.dollars.toFixed(4)}.`);
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
