#!/usr/bin/env node
/**
 * Live Trivia answer-key audit (docs/admin-simplification-plan.md Phase 11; D14, D16, D18).
 *
 *   npm run live-trivia:answer-audit                     free: counts and the most a full run could cost
 *   npm run live-trivia:answer-audit -- --run            paid: propose, then confirm (resumes from the ledger)
 *   npm run live-trivia:answer-audit -- --run --limit=40 paid, the first 40 questions not yet proposed
 *   npm run live-trivia:answer-audit -- --apply          free: append agreed forms to the JSON, write the report
 *
 * Every reply is appended to LEDGER as it arrives, so a stopped run resumes without paying twice. Hard stop: the
 * ledger's total spend plus the calls in flight never pass ANSWER_AUDIT.capDollars ($10). Spend is also written to
 * llm_usage_logs (feature live_answer_audit), one row per run. Prompts carry question data only.
 */
const fs = require("node:fs");
const path = require("node:path");
const {
  ANSWER_AUDIT, CONFIRM_SCHEMA, PROPOSE_SCHEMA, appendAcceptableAnswers, auditItems, confirmPrompt, existingWidening,
  findTwins, isClosestGuess, proposePrompt, readConfirmations, readProposals, screenForm,
} = require("@/lib/liveTriviaAnswerAudit");
const { callJson, claimFor, jsonOf } = require("@/lib/openai/responses.cjs");
const ledger = require("@/lib/openai/ledger.cjs");

const ROOT = path.join(__dirname, "..");
const DIR = path.join(ROOT, "data", "live-trivia", "categories");
const LEDGER = path.join(ROOT, "data", "live-trivia", "answer-audit-2026-12.jsonl");
const REPORT = path.join(ROOT, "docs", "live-trivia-answer-audit-2026-12.md");

const parseArgs = (argv) => {
  const args = { run: false, apply: false, limit: Infinity, atOnce: 4 };
  for (const raw of argv) {
    const [flag, value = ""] = raw.split("=");
    if (raw === "--run") args.run = true;
    else if (raw === "--apply") args.apply = true;
    else if (flag === "--limit" && Number.isInteger(Number(value)) && Number(value) > 0) args.limit = Number(value);
    else if (flag === "--at-once" && Number.isInteger(Number(value)) && Number(value) > 0) args.atOnce = Number(value);
    else throw new Error(`Unknown option: ${raw}`);
  }
  if (args.run && args.apply) throw new Error("Use --run or --apply, not both.");
  return args;
};

const readFiles = () => fs.readdirSync(DIR).filter((f) => f.endsWith(".json")).sort()
  .map((file) => ({ file, text: fs.readFileSync(path.join(DIR, file), "utf8") }))
  .map(({ file, text }) => ({ file, text, json: JSON.parse(text) }));

const readLedger = () => {
  const lines = fs.existsSync(LEDGER) ? fs.readFileSync(LEDGER, "utf8").split("\n").filter(Boolean) : [];
  const proposals = new Map();
  const confirms = new Map();
  let spent = 0;
  for (const line of lines) {
    const row = JSON.parse(line);
    if (row.t === "propose") proposals.set(row.slug, row);
    else if (row.t === "confirm") confirms.set(`${row.slug}\n${row.form}`, row);
    else if (row.t === "spend") spent += row.dollars;
  }
  return { proposals, confirms, spent };
};

const write = (row) => fs.appendFileSync(LEDGER, `${JSON.stringify(row)}\n`);

const chunk = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

/** Forms waiting for the second check: proposed by the AI or taken from a twin question, that passed the screen. */
const confirmQueue = (items, proposals, confirms) => {
  const bySlug = new Map(items.map((item) => [item.slug, item]));
  const queue = [];
  const seen = new Set();
  const add = (item, form, source) => {
    const id = `${item.slug}\n${form}`;
    if (seen.has(id) || confirms.has(id) || screenForm(item, form).screen !== "add") return;
    seen.add(id);
    queue.push({ item, form, source });
  };
  for (const proposal of proposals.values()) {
    const item = bySlug.get(proposal.slug);
    if (item) for (const form of proposal.additions) add(item, form, "ai");
  }
  for (const twin of findTwins(items)) {
    for (const form of twin.forA) add(twin.a, form, "twin");
    for (const form of twin.forB) add(twin.b, form, "twin");
  }
  return queue;
};

const runPaid = async (args, items) => {
  const apiKey = (process.env.OPENAI_API_KEY ?? "").trim().replace(/^"+|"+$/g, "");
  if (!apiKey) throw new Error("OPENAI_API_KEY isn't set.");
  const state = readLedger();
  let committed = state.spent;
  let held = 0;
  const run = { calls: 0, inputTokens: 0, outputTokens: 0, reasoningTokens: 0, dollars: 0 };
  let stopped = false;

  const ask = async (prompt, schema, name) => {
    const claim = claimFor({ model: ANSWER_AUDIT.model, prompt, maxOutputTokens: ANSWER_AUDIT.maxOutputTokens }).dollars;
    if (committed + held + claim > ANSWER_AUDIT.capDollars) {
      stopped = true;
      return null;
    }
    held += claim;
    try {
      const reply = await callJson({ model: ANSWER_AUDIT.model, apiKey, prompt, schema, name, maxOutputTokens: ANSWER_AUDIT.maxOutputTokens, timeoutMs: 180_000 });
      const u = reply.usage;
      committed += u.dollars;
      Object.assign(run, { calls: run.calls + 1, inputTokens: run.inputTokens + u.inputTokens, outputTokens: run.outputTokens + u.outputTokens,
        reasoningTokens: run.reasoningTokens + u.reasoningTokens, dollars: run.dollars + u.dollars });
      write({ t: "spend", model: ANSWER_AUDIT.model, name, ...u });
      try { return jsonOf(reply, name); } catch (error) { console.log(`  unusable reply: ${error.message}`); return null; }
    } catch (error) {
      // No usage came back: a timeout may still be billed, so its reservation stays spent.
      if (/network-or-timeout/.test(error.message)) { committed += claim; write({ t: "spend", model: ANSWER_AUDIT.model, name, dollars: claim, assumed: true }); }
      console.log(`  call failed: ${error.message}`);
      return null;
    } finally {
      held -= claim;
    }
  };

  const pool = async (jobs, work) => {
    const queue = [...jobs];
    await Promise.all(Array.from({ length: args.atOnce }, async () => {
      for (let job = queue.shift(); job && !stopped; job = queue.shift()) await work(job);
    }));
  };

  // 1. Propose.
  const todo = items.filter((item) => !state.proposals.has(item.slug)).slice(0, args.limit);
  const batches = chunk(todo, ANSWER_AUDIT.batchSize);
  let done = 0;
  await pool(batches, async (batch) => {
    const value = await ask(proposePrompt(batch), PROPOSE_SCHEMA, "propose");
    const proposals = value ? readProposals(value, batch) : null;
    for (const p of proposals ?? []) {
      write({ t: "propose", v: ANSWER_AUDIT.promptVersion, ...p });
      state.proposals.set(p.slug, p);
    }
    done += batch.length;
    console.log(`Proposed ${done}/${todo.length} (${proposals?.length ?? 0} of ${batch.length} answered), $${committed.toFixed(3)} spent.`);
  });

  // 2. Confirm, only for questions proposed so far (a --limit run confirms its own questions; twins wait for a full run).
  const proposedOnly = args.limit === Infinity ? items : items.filter((item) => state.proposals.has(item.slug));
  const queue = confirmQueue(proposedOnly, state.proposals, state.confirms);
  let checked = 0;
  await pool(chunk(queue, ANSWER_AUDIT.batchSize), async (pairs) => {
    const value = await ask(confirmPrompt(pairs), CONFIRM_SCHEMA, "confirm");
    const verdicts = value ? readConfirmations(value, pairs.length) : null;
    pairs.forEach(({ item, form, source }, id) => {
      if (!verdicts?.has(id)) return;
      write({ t: "confirm", v: ANSWER_AUDIT.promptVersion, slug: item.slug, form, source, accept: verdicts.get(id) });
    });
    checked += pairs.length;
    console.log(`Confirmed ${checked}/${queue.length}, $${committed.toFixed(3)} spent.`);
  });

  if (run.calls) {
    const { createClient } = require("@supabase/supabase-js");
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const client = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
    const rows = await ledger.recordUsage(client, { feature: "live_answer_audit", byModel: { [ANSWER_AUDIT.model]: run }, metadata: { phase: "admin-simplification 11" } });
    console.log(rows ? "Cost ledger written." : "Cost ledger not written.");
  }
  console.log(`This run: ${run.calls} calls, $${run.dollars.toFixed(3)}. Ledger total: $${committed.toFixed(3)} of $${ANSWER_AUDIT.capDollars}.`);
  if (stopped) { console.log(`STOPPED at the $${ANSWER_AUDIT.capDollars} cap.`); process.exitCode = 1; }
};

const md = (value) => String(value).replace(/\|/g, "\\|").replace(/\n/g, " ");

const apply = (files, items) => {
  const state = readLedger();
  const bySlug = new Map(items.map((item) => [item.slug, item]));
  const added = new Map(); // file -> Map(slug -> forms)
  const rows = { disagree: [], widens: [], wrong: [], ambiguous: [], unconfirmed: [] };
  let addedCount = 0;
  const addedList = [];
  const confirmFor = (slug, form) => state.confirms.get(`${slug}\n${form}`);

  const consider = (item, form, source) => {
    const confirm = confirmFor(item.slug, form);
    // A re-run of --apply still lists what an earlier --apply wrote, so the report covers the whole audit.
    if (confirm?.accept && item.answers.slice(1).includes(form)) {
      if (!addedList.some((row) => row.startsWith(`| ${item.slug} | `) && row.includes(`| ${md(form)} |`))) {
        addedCount++;
        addedList.push(`| ${item.slug} | ${md(item.answers[0])} | ${md(form)} | ${source} |`);
      }
      return;
    }
    const screen = screenForm(item, form);
    if (screen.screen === "widens") { rows.widens.push(`| ${item.slug} | ${md(item.answers[0])} | ${md(form)} | ${md(screen.widens.join(", "))} |`); return; }
    if (screen.screen !== "add") return;
    if (!confirm) { rows.unconfirmed.push(`| ${item.slug} | ${md(form)} |`); return; }
    if (!confirm.accept) { rows.disagree.push(`| ${item.slug} | ${md(item.question)} | ${md(item.answers.join(" / "))} | ${md(form)} | ${source} |`); return; }
    const perFile = added.get(item.file) ?? new Map();
    const forms = perFile.get(item.slug) ?? [];
    if (forms.some((f) => f.toLowerCase() === form.toLowerCase())) return;
    perFile.set(item.slug, [...forms, form]);
    added.set(item.file, perFile);
    // Later forms of the same question are screened against the key with this one in it.
    item.answers = [...item.answers, form];
    addedCount++;
    addedList.push(`| ${item.slug} | ${md(item.answers[0])} | ${md(form)} | ${source} |`);
  };

  for (const proposal of state.proposals.values()) {
    const item = bySlug.get(proposal.slug);
    if (!item) continue;
    for (const form of proposal.additions) consider(item, form, "ai");
    if (proposal.key !== "right") rows.wrong.push(`| ${item.slug} | ${md(item.question)} | ${md(item.answers[0])} | ${proposal.key} | ${md(proposal.note)} |`);
    if (proposal.ambiguous) rows.ambiguous.push(`| ${item.slug} | ${md(item.question)} | ${md(item.answers[0])} | ${md(proposal.note)} |`);
  }
  const twins = findTwins(items);
  for (const twin of twins) {
    for (const form of twin.forA) consider(twin.a, form, "twin");
    for (const form of twin.forB) consider(twin.b, form, "twin");
  }
  // Forms an earlier --apply wrote whose twin pair no longer differs: list them from the ledger.
  for (const confirm of state.confirms.values()) {
    const item = bySlug.get(confirm.slug);
    if (item && confirm.accept && item.answers.slice(1).includes(confirm.form)) consider(item, confirm.form, confirm.source ?? "ai");
  }

  for (const { file, text } of files) {
    const additions = added.get(file);
    if (!additions?.size) continue;
    fs.writeFileSync(path.join(DIR, file), appendAcceptableAnswers(text, additions, file));
  }

  const twinRows = findTwins(items).map((t) => `| ${t.a.slug} | ${t.b.slug} | ${md(t.a.answers.join(" / "))} | ${md(t.b.answers.join(" / "))} |`);
  // Long and mostly alter egos ("Bruce" via "Bruce Wayne" for Batman): Phase 12's judge rules on these (F-D2), so the
  // report shows the count and the first 40.
  const widenAll = items.flatMap((item) => existingWidening(item).map((w) => `| ${item.slug} | ${md(item.answers[0])} | ${md(w.form)} | ${md(w.widens.join(", "))} |`));
  const widenRows = widenAll.length > 40 ? [...widenAll.slice(0, 40), `| … ${widenAll.length - 40} more | | | |`] : widenAll;
  const sections = [
    ["Proposed but the second check said no", "These stay out of the key. Phase 12's judge rules on them if a player types one.", "| Question | Text | Key | Proposed | From |\n|---|---|---|---|---|", rows.disagree],
    ["Stored answer may be wrong", "Your call: fix the key in the JSON, or tell the agent to.", "| Question | Text | Official answer | AI | Why |\n|---|---|---|---|---|", rows.wrong],
    ["Question may have two right answers", "Your call: reword, add the other answer, or leave.", "| Question | Text | Official answer | Why |\n|---|---|---|---|", rows.ambiguous],
    ["Held: adding it would also give points for a shorter answer", "Both checks may agree, but the grader's word-subset rule (F-D2) would then accept the shorter form too, so these were not added.", "| Question | Official answer | Proposed | Would also accept |\n|---|---|---|---|", rows.widens],
    ["Already in the key, and lets a shorter answer score", `Pre-existing (F-D2): ${widenAll.length} in all. Phase 12 sends these shorter answers to the AI judge instead of paying them.`, "| Question | Official answer | Accepted answer | Shorter forms it lets score |\n|---|---|---|---|", widenRows],
    ["Near-duplicate questions whose keys differ", "Each side's extra answers went through the second check for the other (source \"twin\" in the added list). Retiring one needs your OK (plan §8 Q2).", "| Question A | Question B | Key A | Key B |\n|---|---|---|---|", twinRows],
    ["Not checked yet", "Proposed, but the second check hasn't run on these.", "| Question | Proposed |\n|---|---|", rows.unconfirmed],
  ].filter(([, , , list]) => list.length).sort((a, b) => a[3].length - b[3].length);

  const lines = [
    "# Live Trivia answer-key audit, 2026-12",
    "",
    `Written by \`npm run live-trivia:answer-audit -- --apply\` (docs/admin-simplification-plan.md Phase 11). ${items.length} questions; ` +
      `${state.proposals.size} proposed; ${addedCount} answers added to the key, where both AI checks agreed (D14). ` +
      "Shortest list first.",
    "",
    ...sections.flatMap(([title, intro, head, list]) => [`## ${title} (${list.length})`, "", intro, "", head, ...list, ""]),
    `## Added to the key (${addedCount})`,
    "",
    "Appended to `acceptableAnswers` in `data/live-trivia/categories/`. Undo: revert this commit's JSON changes.",
    "",
    "| Question | Official answer | Added | From |\n|---|---|---|---|",
    ...addedList,
    "",
  ];
  fs.writeFileSync(REPORT, lines.join("\n"));
  console.log(`${addedCount} answers added by the audit; ${[...added.values()].reduce((n, m) => n + m.size, 0)} questions written this run. Report: ${path.relative(ROOT, REPORT)}.`);
  for (const [title, , , list] of sections) console.log(`  ${title}: ${list.length}`);
};

const main = async () => {
  const args = parseArgs(process.argv.slice(2));
  const files = readFiles();
  const items = auditItems(files);
  if (args.apply) return apply(files, items);
  if (args.run) return runPaid(args, items);

  const state = readLedger();
  const todo = items.filter((item) => !state.proposals.has(item.slug));
  const batches = chunk(todo, ANSWER_AUDIT.batchSize);
  const ceiling = batches.reduce((sum, b) => sum + claimFor({ model: ANSWER_AUDIT.model, prompt: proposePrompt(b), maxOutputTokens: ANSWER_AUDIT.maxOutputTokens }).dollars, 0);
  const twins = findTwins(items);
  console.log(`${items.length} questions (${items.filter(isClosestGuess).length} closest-guess, ${items.filter((i) => i.picture).length} picture); ${state.proposals.size} already proposed.`);
  console.log(`${batches.length} proposal calls left; the most they could cost is $${ceiling.toFixed(2)} (real spend is far lower; hard stop $${ANSWER_AUDIT.capDollars}).`);
  console.log(`${twins.length} near-duplicate pairs with different keys; ${items.filter((i) => existingWidening(i).length).length} keys already let a shorter answer score.`);
  console.log(`Ledger so far: $${state.spent.toFixed(3)}. Nothing sent. Add --run to propose and confirm, --apply to write.`);
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
