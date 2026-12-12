#!/usr/bin/env node
/**
 * Live Trivia key fixes (docs/admin-simplification-plan.md Phase 11.3). Proposes a fix for every question Phase 11
 * (and 11.2) flagged; changes no question. Andrew approves the list; Phase 11.4 applies it.
 *
 *   npm run live-trivia:key-fixes                      free: counts, spend so far, a projection
 *   npm run live-trivia:key-fixes -- --run --limit=10  paid: fact-check (web search), then the second check
 *   npm run live-trivia:key-fixes -- --run             paid: everything not done yet (resumes from the ledger)
 *   npm run live-trivia:key-fixes -- --report          free: write data/live-trivia/key-fixes-2026-12.json and the doc
 *   npm run live-trivia:key-fixes -- --apply           free (Phase 11.4): write the approved fixes into the category files
 *
 * Every reply is appended to LEDGER as it arrives, so a stopped run resumes without paying twice. Hard stop: the
 * ledger's total spend plus the calls in flight never pass KEY_FIXES.capDollars ($15). Spend (web search fees
 * included) is also written to llm_usage_logs (feature live_answer_audit), one row per run. Prompts carry question
 * data only.
 */
const fs = require("node:fs");
const path = require("node:path");
const { auditItems } = require("@/lib/liveTriviaAnswerAudit");
const {
  CHECK_SCHEMA, FIX_SCHEMA, KEY_FIXES, applyKeyFixes, backedSources, checkPrompt, decide, fixItems, fixPrompt, fixReport, isPictureOnly,
  isApproved, needsCheck, numberRecords, readCheck, readFix, validRecord,
} = require("@/lib/liveTriviaKeyFixes");
const { callJson, claimFor, jsonOf } = require("@/lib/openai/responses.cjs");
const ledger = require("@/lib/openai/ledger.cjs");
const { normalizeAndValidate } = require("./import-trivia-questions.cjs");

const ROOT = path.join(__dirname, "..");
const DIR = path.join(ROOT, "data", "live-trivia", "categories");
const AUDIT = path.join(ROOT, "data", "live-trivia", "answer-audit-2026-12.jsonl");
const PICTURES = path.join(ROOT, "data", "live-trivia", "picture-audit-2026-12.jsonl");
const LEDGER = path.join(ROOT, "data", "live-trivia", "key-fixes-2026-12.jsonl");
const RECORDS = path.join(ROOT, "data", "live-trivia", "key-fixes-2026-12.json");
const REPORT = path.join(ROOT, "docs", "live-trivia-key-fixes-2026-12.md");
const TOOLS = [{ type: "web_search", search_context_size: KEY_FIXES.searchContextSize }];

const parseArgs = (argv) => {
  const args = { run: false, report: false, apply: false, limit: Infinity, atOnce: 4 };
  for (const raw of argv) {
    const [flag, value = ""] = raw.split("=");
    if (raw === "--run") args.run = true;
    else if (raw === "--report") args.report = true;
    else if (raw === "--apply") args.apply = true;
    else if (flag === "--limit" && Number.isInteger(Number(value)) && Number(value) > 0) args.limit = Number(value);
    else if (flag === "--at-once" && Number.isInteger(Number(value)) && Number(value) > 0) args.atOnce = Number(value);
    else throw new Error(`Unknown option: ${raw}`);
  }
  if ([args.run, args.report, args.apply].filter(Boolean).length > 1) throw new Error("Use one of --run, --report, --apply.");
  return args;
};

const jsonl = (file) => (fs.existsSync(file) ? fs.readFileSync(file, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)) : []);

const readItems = () => {
  const files = fs.readdirSync(DIR).filter((f) => f.endsWith(".json")).sort()
    .map((file) => ({ file, json: JSON.parse(fs.readFileSync(path.join(DIR, file), "utf8")) }));
  const flags = new Map();
  for (const row of jsonl(AUDIT)) if (row.t === "propose") flags.set(row.slug, row);
  const pictures = new Map();
  for (const row of jsonl(PICTURES)) if (row.t === "check") pictures.set(row.slug, row);
  return fixItems(auditItems(files), files, [...flags.values()], [...pictures.values()]);
};

const readLedger = () => {
  const state = { fix: new Map(), check: new Map(), spent: 0, calls: 0, searches: 0 };
  for (const row of jsonl(LEDGER)) {
    if (row.t === "fix") state.fix.set(row.slug, row);
    // A check asked with an older prompt doesn't count: it is asked again.
    else if (row.t === "check" && row.v === KEY_FIXES.checkPromptVersion) state.check.set(row.slug, row);
    else if (row.t === "spend") { state.spent += row.dollars; state.calls += 1; state.searches += row.searches ?? 0; }
  }
  return state;
};

const write = (row) => fs.appendFileSync(LEDGER, `${JSON.stringify({ ...row, at: new Date().toISOString() })}\n`);
const today = () => new Date().toISOString().slice(0, 10);
const replyOf = (row) => (row ? readFix(row) : null);
const checkOf = (row) => (row ? readCheck(row) : null);
const fixClaim = (item) => claimFor({ model: KEY_FIXES.model, prompt: fixPrompt(item, today()), maxOutputTokens: KEY_FIXES.maxOutputTokens, searches: KEY_FIXES.fixSearches }).dollars;
const checkClaim = (item) => claimFor({ model: KEY_FIXES.model, prompt: checkPrompt(item, "reword", { question: item.question, answer: item.answer, acceptableAnswers: item.acceptableAnswers }, today()), maxOutputTokens: KEY_FIXES.maxOutputTokens, searches: KEY_FIXES.checkSearches }).dollars;

const runPaid = async (args, items) => {
  const apiKey = (process.env.OPENAI_API_KEY ?? "").trim().replace(/^"+|"+$/g, "");
  if (!apiKey) throw new Error("OPENAI_API_KEY isn't set.");
  const state = readLedger();
  let committed = state.spent;
  let held = 0;
  const run = { calls: 0, inputTokens: 0, outputTokens: 0, reasoningTokens: 0, dollars: 0, searches: 0 };
  let stopped = false;
  const model = KEY_FIXES.model;

  const ask = async (prompt, schema, name, searches) => {
    const claim = claimFor({ model, prompt, maxOutputTokens: KEY_FIXES.maxOutputTokens, searches }).dollars;
    if (committed + held + claim > KEY_FIXES.capDollars) {
      stopped = true;
      return null;
    }
    held += claim;
    try {
      const reply = await callJson({ model, apiKey, prompt, schema, name, maxOutputTokens: KEY_FIXES.maxOutputTokens, timeoutMs: 240_000, tools: TOOLS, maxToolCalls: searches });
      const u = reply.usage;
      committed += u.dollars;
      Object.assign(run, { calls: run.calls + 1, inputTokens: run.inputTokens + u.inputTokens, outputTokens: run.outputTokens + u.outputTokens,
        reasoningTokens: run.reasoningTokens + u.reasoningTokens, dollars: run.dollars + u.dollars, searches: run.searches + reply.searches });
      write({ t: "spend", model, name, ...u, searches: reply.searches });
      try { return { value: jsonOf(reply, name), consulted: reply.sources }; } catch (error) { console.log(`  unusable reply: ${error.message}`); return null; }
    } catch (error) {
      // No usage came back: a timeout may still be billed, so its reservation stays spent.
      if (/network-or-timeout/.test(error.message)) { committed += claim; write({ t: "spend", model, name, dollars: claim, assumed: true }); }
      console.log(`  call failed: ${error.message}`);
      return null;
    } finally {
      held -= claim;
    }
  };

  const open = items.filter((item) => !isPictureOnly(item));
  const todo = open.filter((item) => !state.fix.has(item.slug)).slice(0, args.limit);
  const pending = new Set(todo.map((item) => item.slug));
  // Questions fixed on an earlier run whose second check didn't finish come along too.
  const jobs = [...open.filter((item) => !pending.has(item.slug) && state.fix.has(item.slug) && !state.check.has(item.slug)), ...todo];
  let done = 0;
  const queue = [...jobs];
  await Promise.all(Array.from({ length: args.atOnce }, async () => {
    for (let item = queue.shift(); item && !stopped; item = queue.shift()) {
      let fixRow = state.fix.get(item.slug);
      if (!fixRow) {
        const got = await ask(fixPrompt(item, today()), FIX_SCHEMA, "key_fix", KEY_FIXES.fixSearches);
        const reply = got ? readFix(got.value) : null;
        if (!reply) { done++; continue; }
        fixRow = { t: "fix", v: KEY_FIXES.promptVersion, slug: item.slug, ...reply, consulted: got.consulted };
        write(fixRow);
        state.fix.set(item.slug, fixRow);
      }
      const reply = replyOf(fixRow);
      if (!state.check.has(item.slug) && needsCheck(item, reply, fixRow.consulted, normalizeAndValidate)) {
        const pendingAfter = decide(item, reply, fixRow.consulted, null, normalizeAndValidate).after;
        const got = await ask(checkPrompt(item, reply.fix, pendingAfter, today()), CHECK_SCHEMA, "key_fix_check", KEY_FIXES.checkSearches);
        const check = got ? readCheck(got.value) : null;
        if (check) {
          const row = { t: "check", v: KEY_FIXES.checkPromptVersion, slug: item.slug, ...check, consulted: got.consulted };
          write(row);
          state.check.set(item.slug, row);
        }
      }
      done++;
      const decision = decide(item, reply, fixRow.consulted, checkOf(state.check.get(item.slug)), normalizeAndValidate);
      console.log(`${done}/${jobs.length} ${item.slug}: ${reply.verdict} / ${reply.fix} -> ${decision.status}${decision.reason ? ` (${decision.reason})` : ""}. $${committed.toFixed(3)} spent.`);
    }
  }));

  if (run.calls) {
    const { createClient } = require("@supabase/supabase-js");
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const client = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
    const rows = await ledger.recordUsage(client, { feature: "live_answer_audit", byModel: { [model]: run }, metadata: { phase: "admin-simplification 11.3", searches: run.searches } });
    console.log(rows ? "Cost ledger written." : "Cost ledger not written.");
  }
  const perCall = run.calls ? run.dollars / run.calls : 0;
  console.log(`This run: ${run.calls} calls, ${run.searches} searches, $${run.dollars.toFixed(3)} ($${perCall.toFixed(4)} a call). Ledger total: $${committed.toFixed(3)} of $${KEY_FIXES.capDollars}.`);
  if (stopped) { console.log(`STOPPED at the $${KEY_FIXES.capDollars} cap.`); process.exitCode = 1; }
};

const report = (items) => {
  // Once Andrew has answered (Phase 11.4), the list is fixed: a rewrite would read the edited files and renumber it.
  if (fs.existsSync(RECORDS) && JSON.parse(fs.readFileSync(RECORDS, "utf8")).some((r) => r.approved !== undefined)) {
    throw new Error("The list has Andrew's approval; --report would rewrite it. Nothing written.");
  }
  const state = readLedger();
  const records = items.map((item) => {
    const before = { question: item.question, answer: item.answer, acceptableAnswers: item.acceptableAnswers, ...(item.imageUrl ? { imageUrl: item.imageUrl } : {}) };
    if (isPictureOnly(item)) {
      const decision = decide(item, null, [], null, normalizeAndValidate);
      return { slug: item.slug, file: item.file, flags: item.flags, verdict: "picture", fix: "picture", before, after: decision.after,
        sources: [item.imageUrl], why: item.notes[0] ?? "", check: null, status: decision.status, reason: decision.reason, held: decision.held };
    }
    const fixRow = state.fix.get(item.slug);
    const reply = replyOf(fixRow);
    const checkRow = state.check.get(item.slug);
    const check = checkOf(checkRow);
    const decision = decide(item, reply, fixRow?.consulted ?? [], check, normalizeAndValidate);
    const backed = reply ? backedSources(reply.sources, fixRow.consulted ?? []) : [];
    return {
      slug: item.slug, file: item.file, flags: item.flags, verdict: reply?.verdict ?? "unsure", fix: reply?.fix ?? "none", before,
      after: reply?.fix === "retire" ? null : decision.after, sources: backed.length ? backed : reply?.sources ?? [], why: reply?.why ?? "",
      check: check ? { ok: check.ok, why: check.why, sources: backedSources(check.sources, checkRow.consulted ?? []) } : null,
      status: decision.status, reason: decision.reason, held: decision.held,
    };
  });
  const numbered = numberRecords(records);
  const bad = numbered.filter((record) => !validRecord(record));
  if (bad.length) throw new Error(`Invalid records, nothing written: ${bad.map((r) => r.slug).join(", ")}`);
  fs.writeFileSync(RECORDS, `${JSON.stringify(numbered, null, 2)}\n`);
  fs.writeFileSync(REPORT, fixReport(numbered, { spent: state.spent, calls: state.calls, searches: state.searches }));
  const counts = {};
  for (const r of numbered) counts[`${r.status} ${r.fix}`] = (counts[`${r.status} ${r.fix}`] ?? 0) + 1;
  console.log(counts);
  console.log(`Written: ${path.relative(ROOT, RECORDS)}, ${path.relative(ROOT, REPORT)}.`);
};

/** Phase 11.4: write every approved record into its category file (text edits, deep-equal checked). */
const apply = () => {
  const records = JSON.parse(fs.readFileSync(RECORDS, "utf8"));
  const bad = records.filter((r) => !validRecord(r));
  if (bad.length) throw new Error(`Invalid records, nothing written: ${bad.map((r) => r.slug).join(", ")}`);
  const approved = records.filter(isApproved);
  if (!approved.length) throw new Error("No approved records.");
  const byFile = new Map();
  for (const r of approved) byFile.set(r.file, [...(byFile.get(r.file) ?? []), r]);
  // Every file is edited in memory first, so one refusal writes nothing at all.
  const results = [...byFile].map(([file, list]) => ({ file, ...applyKeyFixes(fs.readFileSync(path.join(DIR, file), "utf8"), list, file) }));
  for (const { file, text } of results) fs.writeFileSync(path.join(DIR, file), text);
  const counts = {};
  for (const r of approved) counts[r.fix] = (counts[r.fix] ?? 0) + 1;
  const applied = results.reduce((n, r) => n + r.applied.length, 0), already = results.reduce((n, r) => n + r.already.length, 0);
  console.log(`${approved.length} approved (${JSON.stringify(counts)}): ${applied} applied now, ${already} already applied.`);
  for (const { file, applied: a } of results) if (a.length) console.log(`  ${file}: ${a.length}`);
};

const main = async () => {
  const args = parseArgs(process.argv.slice(2));
  if (args.apply) return apply();
  const items = readItems();
  if (args.report) return report(items);
  if (args.run) return runPaid(args, items);

  const state = readLedger();
  const open = items.filter((item) => !isPictureOnly(item));
  const left = open.filter((item) => !state.fix.has(item.slug));
  const ceiling = left.reduce((sum, item) => sum + fixClaim(item) + checkClaim(item), 0);
  const perCall = state.calls ? state.spent / state.calls : 0;
  const counts = {};
  for (const item of items) for (const flag of item.flags) counts[flag] = (counts[flag] ?? 0) + 1;
  console.log(`${items.length} flagged questions (${JSON.stringify(counts)}); ${items.length - open.length} picture fixes need no call.`);
  console.log(`${state.fix.size} fact-checked, ${state.check.size} second checks; ${left.length} left; the most they could reserve is $${ceiling.toFixed(2)}.`);
  if (perCall) console.log(`So far $${state.spent.toFixed(3)} over ${state.calls} calls ($${perCall.toFixed(4)} a call); ${left.length} left at up to 2 calls each projects about $${(state.spent + perCall * left.length * 2).toFixed(2)} in all (cap $${KEY_FIXES.capDollars}).`);
  console.log("Nothing sent. Add --run to check (try --limit=10 first), --report to write the list.");
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
