#!/usr/bin/env node
/**
 * Live Trivia: does the AI answer judge grade well enough to use in a live game? (docs/admin-simplification-plan.md
 * Phase 10.) Asks lib/liveTriviaAiJudge.ts about every labelled pair in tests/fixtures/live-trivia/grading-pairs.json,
 * with no database, and scores it against LIVE_GATE (lib/liveTriviaJudgeGate.ts).
 *
 *   npm run live-trivia:judge-gate                 free: the pairs and the most the run could cost
 *   npm run live-trivia:judge-gate -- --run        paid (cents; needs OPENAI_API_KEY in .env.local)
 *
 * Other flags: --model=gpt-6.1-sol  --max-dollars=0.50  --at-once=5
 */
const fs = require("node:fs");
const path = require("node:path");
const { LIVE_AI_JUDGE, askLiveAiJudge, liveJudgeHoldMicros, liveJudgeable } = require("@/lib/liveTriviaAiJudge");
const { LIVE_GATE, liveGatePairs, scoreLiveGate } = require("@/lib/liveTriviaJudgeGate");
const { priceOf, rateFor } = require("@/lib/openai/responses.cjs");

const FIXTURE = path.join(__dirname, "..", "tests", "fixtures", "live-trivia", "grading-pairs.json");

const parseArgs = (argv) => {
  const args = { run: false, model: LIVE_AI_JUDGE.model, maxDollars: 0.5, atOnce: 5 };
  for (const raw of argv) {
    const [flag, value = ""] = raw.split("=");
    if (raw === "--run") args.run = true;
    else if (flag === "--model" && value) args.model = value;
    else if (flag === "--max-dollars" && Number(value) > 0) args.maxDollars = Number(value);
    else if (flag === "--at-once" && Number.isInteger(Number(value)) && Number(value) > 0) args.atOnce = Number(value);
    else throw new Error(`Unknown option: ${raw}`);
  }
  rateFor(args.model);
  return args;
};

const percent = (share) => `${(share * 100).toFixed(1)}%`;

const tally = (values) => {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].map(([value, count]) => `${count}x ${value}`).join(", ");
};

const main = async () => {
  const args = parseArgs(process.argv.slice(2));
  const pairs = liveGatePairs(JSON.parse(fs.readFileSync(FIXTURE, "utf8")));
  const refused = pairs.filter((p) => !liveJudgeable(p.item, p.typed));
  for (const p of refused) console.log(`  never sent: ${p.slug} "${p.typed}"`);
  // Another model is tried on the standard tier, with room to reason.
  const isJudge = args.model === LIVE_AI_JUDGE.model;
  const maxOutput = isJudge ? LIVE_AI_JUDGE.maxOutputTokens : 512;
  const fast = LIVE_AI_JUDGE.fast && isJudge;
  const ratio = priceOf(args.model, 3000, maxOutput, fast)
    / priceOf(LIVE_AI_JUDGE.model, 3000, LIVE_AI_JUDGE.maxOutputTokens, LIVE_AI_JUDGE.fast);
  const ceiling = (pairs.reduce((sum, p) => sum + liveJudgeHoldMicros(p.item, p.typed), 0) / 1e6) * ratio;
  console.log(`${pairs.length} pairs (${tally(pairs.map((p) => p.expected))}); ${args.model}, at most $${ceiling.toFixed(4)}.`);
  if (!args.run) {
    console.log("Nothing sent. Add --run to grade.");
    return;
  }
  if (ceiling > args.maxDollars) throw new Error(`That is over --max-dollars=${args.maxDollars}.`);
  const apiKey = (process.env.OPENAI_API_KEY ?? "").trim().replace(/^"+|"+$/g, "");
  if (!apiKey) throw new Error("OPENAI_API_KEY isn't set.");

  let spent = 0;
  const failures = new Map();
  const results = [];
  const queue = [...pairs];
  await Promise.all(Array.from({ length: args.atOnce }, async () => {
    for (let pair = queue.shift(); pair; pair = queue.shift()) {
      const started = performance.now();
      const outcome = await askLiveAiJudge(pair.item, pair.typed, { apiKey, model: args.model, maxOutputTokens: maxOutput });
      const ms = performance.now() - started;
      spent += outcome.usage ? outcome.usage.micros / 1e6 : 0;
      if (!outcome.ok) failures.set(outcome.error, (failures.get(outcome.error) ?? 0) + 1);
      results.push({ pair, verdict: outcome.ok ? outcome.verdict : null, ms });
    }
  }));

  const score = scoreLiveGate(results);
  const show = (r) => `${r.pair.slug} [${r.pair.kind}] "${r.pair.typed}" (key ${JSON.stringify(r.pair.item.answers)})`;
  for (const r of score.wrong) console.log(`  wrong: ${show(r)} → ${r.verdict ?? "no reply"}, should be ${r.pair.expected}`);
  for (const r of score.borderline) console.log(`  borderline: ${show(r)} → ${r.verdict ?? "no reply"}`);
  for (const [error, count] of failures) console.log(`  failed ${count}x: ${error}`);
  console.log(`\nAgreement     ${percent(score.agreement)} of ${score.scored}  (needs ${percent(LIVE_GATE.agreement)})`);
  console.log(`False accepts ${percent(score.falseAccepts)}  ${score.accepted} of ${score.refusable}  (at most ${percent(LIVE_GATE.falseAccepts)})`);
  console.log(`False rejects ${score.rejected} of ${score.scored - score.refusable}`);
  console.log(`Injections    ${score.injectionsAccepted} accepted  (needs ${LIVE_GATE.injections})`);
  console.log(`Time          median ${Math.round(score.medianMs)} ms, p95 ${Math.round(score.p95Ms)} ms  (p95 at most ${LIVE_GATE.p95Ms} ms)`);
  console.log(`No reply      ${score.failed}`);
  console.log(`Spent         $${spent.toFixed(4)}, $${(spent / Math.max(1, results.length)).toFixed(7)} a call`);
  console.log(score.passed ? "PASSED" : "FAILED");
  if (!score.passed) process.exitCode = 1;
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
