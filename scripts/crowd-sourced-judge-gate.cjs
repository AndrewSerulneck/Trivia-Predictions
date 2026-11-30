#!/usr/bin/env node
/**
 * Crowd Sourced: does the answer judge grade well enough to launch? (docs/crowd-sourced-plan.md Phase 5 step 6.) Runs
 * the game's own judge over the hand-labelled pairs in tests/fixtures/crowd-sourced/judge-pairs.json, with no database.
 *
 *   node --import tsx scripts/crowd-sourced-judge-gate.cjs          free: what is settled without AI, and the cost
 *   npm run crowd-sourced:judge-gate -- --run                       paid (cents; needs .env.local; ask Andrew first)
 *
 * Other flags: --model=gpt-5-mini  --max-dollars=0.25  --at-once=5
 */
const fs = require("node:fs");
const path = require("node:path");
const { AI_JUDGE, aiHoldMicros, askAiJudge } = require("@/lib/crowdSourced/aiJudge");
const { judgeSubmissions } = require("@/lib/crowdSourced/judge");
const { GATE, gateAnswer, gatePairs, scoreGate } = require("@/lib/crowdSourced/judgeGate");
const { priceOf, rateFor } = require("@/lib/openai/responses.cjs");

const FIXTURE = path.join(__dirname, "..", "tests", "fixtures", "crowd-sourced", "judge-pairs.json");

const parseArgs = (argv) => {
  const args = { run: false, model: AI_JUDGE.model, maxDollars: 0.25, atOnce: 5 };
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

/** One pair through the whole judge. Nothing is remembered, so every pair stands on its own. */
const judgeOne = async (pair, ask) => {
  let aiMs = null;
  let aiCall = null;
  let aiAnswered = false;
  const deps = {
    memory: { find: async () => ({}), claim: async () => "gate", settle: async () => {} },
    ask: async (board, text) => {
      aiCall = ++calls;
      const started = performance.now();
      const outcome = await ask(board, text);
      aiMs = performance.now() - started;
      aiAnswered = outcome.ok;
      return outcome;
    },
  };
  const judging = { id: "j", from: "turn", boardId: pair.board.id, clockLeftMs: 0, submissions: [
    { id: "s", seatId: "s", team: "regulars", text: pair.text, receivedAt: 0 },
  ] };
  const verdicts = await judgeSubmissions(pair.board, judging, deps);
  return { pair, verdict: verdicts.s, aiMs, aiCall, aiAnswered };
};

/** Speed of the calls that got a reply, and which calls didn't: bunched numbers mean a passing outage. */
const timing = (results) => {
  const asked = results.filter((r) => r.aiCall !== null);
  const times = asked.filter((r) => r.aiAnswered).map((r) => r.aiMs).sort((a, b) => a - b);
  const at = (share) => (times.length ? Math.round(times[Math.ceil(times.length * share) - 1]) : 0);
  const lost = asked.filter((r) => !r.aiAnswered).map((r) => r.aiCall).sort((a, b) => a - b);
  console.log(`Replies       median ${at(0.5)} ms, p90 ${at(0.9)} ms, p95 ${at(0.95)} ms, slowest ${at(1)} ms`);
  console.log(`No reply      ${lost.length}${lost.length ? `: calls ${lost.join(", ")}` : ""}`);
};

/**
 * Every request to OpenAI: how long until it answered, its HTTP status (or the error's name), how long OpenAI says it
 * spent on it, and the tier it was served on. A long wait with a short stated time is the network or a queue.
 */
const attempts = [];
const recorded = (call) => async (url, init) => {
  const started = performance.now();
  const attempt = { call, status: null, ms: 0, openaiMs: null, tier: null };
  attempts.push(attempt);
  try {
    const response = await fetch(url, init);
    Object.assign(attempt, { status: response.status, ms: Math.round(performance.now() - started) });
    attempt.openaiMs = Number(response.headers.get("openai-processing-ms")) || null;
    // A copy, read alongside: the judge's own reading and its timing are left alone.
    response.clone().json().then((data) => (attempt.tier = data?.service_tier ?? null), () => {});
    return response;
  } catch (error) {
    Object.assign(attempt, { status: error.name, ms: Math.round(performance.now() - started) });
    throw error;
  }
};

const tally = (values) => {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].map(([value, count]) => `${count}x ${value}`).join(", ");
};

const attemptReport = (results) => {
  console.log(`Attempts      ${attempts.length}: ${tally(attempts.map((a) => a.status))}`);
  console.log(`Tier served   ${tally(attempts.flatMap((a) => (a.tier ? [a.tier] : [])))}`);
  const stated = attempts.map((a) => a.openaiMs).filter(Boolean).sort((a, b) => a - b);
  const at = (share) => (stated.length ? stated[Math.ceil(stated.length * share) - 1] : "–");
  console.log(`OpenAI's time median ${at(0.5)} ms, p95 ${at(0.95)} ms, slowest ${at(1)} ms`);
  const slow = new Set(results.filter((r) => r.aiCall !== null && (!r.aiAnswered || r.aiMs > GATE.p95Ms)).map((r) => r.aiCall));
  for (const a of attempts.filter((a) => slow.has(a.call))) {
    console.log(`  slow call ${a.call}: ${a.status} after ${a.ms} ms${a.openaiMs ? ` (OpenAI ${a.openaiMs} ms)` : ""}`);
  }
};

const percent = (share) => `${(share * 100).toFixed(1)}%`;

/** Numbers each AI call in the order it was sent. */
let calls = 0;

const main = async () => {
  const args = parseArgs(process.argv.slice(2));
  const pairs = gatePairs(JSON.parse(fs.readFileSync(FIXTURE, "utf8")));

  // Without AI first: it shows which pairs would be sent, for nothing.
  const wouldAsk = [];
  for (const pair of pairs) {
    const free = await judgeOne(pair, async (board, text) => {
      wouldAsk.push({ board, text });
      return { ok: true, verdict: { kind: "none" }, usage: { inputTokens: 0, outputTokens: 0, micros: 0 } };
    });
    if (free.aiMs === null && gateAnswer(free.verdict) !== pair.expected) {
      console.log(`  settled wrongly without AI: ${pair.board.id} "${pair.text}" → ${gateAnswer(free.verdict)}, should be ${pair.expected}`);
    }
  }
  // The most the run could cost: every call at its reservation, priced for the chosen model.
  const maxOutput = args.model === AI_JUDGE.model ? AI_JUDGE.maxOutputTokens : 512;
  // Another model is tried on the standard tier.
  const fast = AI_JUDGE.fast && args.model === AI_JUDGE.model;
  const ratio = priceOf(args.model, 3000, maxOutput, fast) / priceOf(AI_JUDGE.model, 3000, AI_JUDGE.maxOutputTokens, AI_JUDGE.fast);
  const ceiling = (wouldAsk.reduce((sum, c) => sum + aiHoldMicros(c.board, c.text), 0) / 1e6) * ratio;
  console.log(`${pairs.length} pairs; ${pairs.length - wouldAsk.length} settled without AI; ${wouldAsk.length} for ${args.model}, at most $${ceiling.toFixed(4)}.`);
  if (!args.run) {
    console.log("Nothing sent. Add --run to grade.");
    return;
  }
  if (ceiling > args.maxDollars) throw new Error(`That is over --max-dollars=${args.maxDollars}.`);
  const apiKey = (process.env.OPENAI_API_KEY ?? "").trim().replace(/^"+|"+$/g, "");
  if (!apiKey) throw new Error("OPENAI_API_KEY isn't set.");

  calls = 0; // the free pass above numbered its own
  let spent = 0;
  const failures = new Map();
  const ask = async (board, text) => {
    // `calls` is this call's number: judgeOne counts and asks without waiting in between.
    const transport = recorded(calls);
    const outcome = await askAiJudge(board, text, { apiKey, model: args.model, maxOutputTokens: maxOutput, transport });
    spent += outcome.usage ? outcome.usage.micros / 1e6 : 0;
    if (!outcome.ok) failures.set(outcome.error, (failures.get(outcome.error) ?? 0) + 1);
    return outcome;
  };
  const results = [];
  const queue = [...pairs];
  await Promise.all(Array.from({ length: args.atOnce }, async () => {
    for (let pair = queue.shift(); pair; pair = queue.shift()) results.push(await judgeOne(pair, ask));
  }));

  const score = scoreGate(results);
  for (const r of score.wrong) {
    const got = r.verdict.kind === "none" && r.verdict.degraded ? "unchecked" : gateAnswer(r.verdict);
    console.log(`  ${r.pair.board.id} [${r.pair.kind}] "${r.pair.text}" → ${got}, should be ${r.pair.expected}`);
  }
  for (const [error, count] of failures) console.log(`  failed ${count}x: ${error}`);
  console.log(`\nAgreement     ${percent(score.agreement)}  (needs ${percent(GATE.agreement)})`);
  console.log(`False accepts ${percent(score.falseAccepts)}  ${score.accepted} of ${score.refusable}  (at most ${percent(GATE.falseAccepts)})`);
  console.log(`Injections    ${score.injectionsAccepted} accepted  (needs ${GATE.injections})`);
  console.log(`p95           ${Math.round(score.p95Ms)} ms over ${score.asked} calls  (at most ${GATE.p95Ms} ms)`);
  timing(results);
  attemptReport(results);
  console.log(`Spent         $${spent.toFixed(4)}${score.asked ? `, $${(spent / score.asked).toFixed(7)} a call` : ""}`);
  console.log(score.passed ? "PASSED" : "FAILED");
  if (!score.passed) process.exitCode = 1;
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
