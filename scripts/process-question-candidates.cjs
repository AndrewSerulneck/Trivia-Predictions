#!/usr/bin/env node
/* Nightly: gate today's question-writer candidates (docs/speed-trivia-backlog-and-quality-plan.md Phases 4b, 4c).
 *
 *   node --env-file=.env.local scripts/process-question-candidates.cjs --game speed|live [--threshold 3] [--report <dir>]
 *
 * Speed: admits through signed admission as pending_review. Live: leaves passing candidates waiting in Quick Review's
 * Live mode (the JSON is changed only by Publish). Live's repeat check reads data/live-trivia/categories from this
 * checkout (read-only).
 * Paid: Speed's bar test and repeat check spend inside SPEED_TRIVIA_MAX_DOLLARS (the nightly's approved $0.50); Live's
 * inside QUESTION_WRITER_LIVE_MAX_DOLLARS (default $0.50, CR-B.4). A day with no ChatGPT batch writes nothing (no fallback writer, D40).
 * Exit code 1 on a fatal error; candidates not yet settled stay `received`, so re-running the same UTC day continues.
 *
 * Catch-up (admin simplification Phase 7): GitHub starts scheduled runs hours late, so the writer's batch can land
 * after the nightly for its day has run (2026-12-02 Live), or a run crashes (2026-11-23, 2026-12-09 Speed). After
 * tonight's batch, up to MAX_CATCH_UP_RUNS earlier days from the last CATCH_UP_DAYS with candidates still `received`
 * are processed too, oldest first (each inside its own budget). Older leftovers are settled `skipped` / `stale`.
 * Live's review cap is one per night across all of these runs (CR-B.2, F7): each run gets LIVE_DAILY_REVIEW minus what
 * earlier runs tonight left waiting (`reviewRoom`).
 */
const fs = require('node:fs');
const path = require('node:path');
const { clientFromEnv } = require('./lib/speedTriviaServiceClient.cjs');
const { processSpeedDay, DEFAULT_THRESHOLD } = require('../lib/question-writer/process.cjs');
const { processLiveDay } = require('../lib/question-writer/liveProcess.cjs');
const { isoDay } = require('../lib/question-variety/map.cjs');
const { LIVE_DAILY_REVIEW } = require('../lib/question-variety/slots.cjs');

const CATCH_UP_DAYS = 14;
const MAX_CATCH_UP_RUNS = 2;
const DAY_MS = 86_400_000;

const parseArgs = argv => {
  const args = { game: null, threshold: DEFAULT_THRESHOLD, report: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--game') args.game = argv[++i];
    else if (arg === '--threshold') args.threshold = Number(argv[++i]);
    else if (arg === '--report') args.report = argv[++i];
    else throw new Error(`unknown option ${arg}`);
  }
  if (args.game !== 'speed' && args.game !== 'live') throw new Error('--game must be speed or live.');
  if (!Number.isInteger(args.threshold) || args.threshold < 1 || args.threshold > 5) throw new Error('--threshold must be 1-5.');
  return args;
};

const writeReport = (dir, report) => {
  if (!dir) return;
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.writeFileSync(path.join(dir, 'question-writer-report.json'), JSON.stringify(report, null, 2), { mode: 0o600 });
};

// A day's own batch: Live conversions carry `slot.kind` and are read by every run, so they are never "stuck".
const ownBatch = (query, game) => (game === 'live' ? query.is('slot->>kind', null) : query);

/** Earlier run dates (inside the window) with candidates still `received`, oldest first. One bounded read. */
const stuckRunDates = async (client, game, today) => {
  const from = isoDay(new Date(today.getTime() - CATCH_UP_DAYS * DAY_MS));
  const { data, error } = await ownBatch(client.from('question_candidates').select('run_date').eq('game', game)
    .eq('status', 'received').lt('run_date', isoDay(today)).gte('run_date', from), game)
    .order('run_date', { ascending: true }).limit(200);
  if (error) throw new Error(`stuck run read failed: ${error.message ?? 'unknown'}`);
  return [...new Set((data ?? []).map(row => row.run_date))].slice(0, MAX_CATCH_UP_RUNS);
};

/** Candidates still `received` from before the window: written for a brief long gone. Returns how many. */
const settleStale = async (client, game, today) => {
  const before = isoDay(new Date(today.getTime() - CATCH_UP_DAYS * DAY_MS));
  const { data, error } = await ownBatch(client.from('question_candidates')
    .update({ status: 'skipped', reason: 'stale', processed_at: new Date().toISOString() })
    .eq('game', game).eq('status', 'received').lt('run_date', before), game).select('id');
  if (error) throw new Error(`stale settle failed: ${error.message ?? 'unknown'}`);
  return (data ?? []).length;
};

const main = async (argv, { client = clientFromEnv(), today = new Date(), log = console.log, warn = console.warn,
  processors = { live: processLiveDay, speed: processSpeedDay } } = {}) => {
  const args = parseArgs(argv);
  const run = processors[args.game];
  const reports = [];
  let fatal = null;
  let waitingTonight = 0;
  // Tonight's batch first, then each stuck day on its own: one failing day never blocks the others.
  const attempt = async runDate => {
    try {
      const room = args.game === 'live' ? { reviewRoom: Math.max(0, LIVE_DAILY_REVIEW - waitingTonight) } : {};
      const report = await run({ client, threshold: args.threshold, today, ...(runDate ? { runDate } : {}), ...room });
      waitingTonight += Number(report?.waiting) || 0;
      reports.push(report);
      log(JSON.stringify(report));
    } catch (error) {
      waitingTonight += Number(error.report?.waiting) || 0;
      reports.push({ ...(error.report ?? {}), ...(runDate ? { runDate } : {}), fatal: error.code ?? 'failure', message: error.message, ...(error.evidence?.reason ? { detail: error.evidence.reason } : {}) });
      fatal ??= error;
    }
  };
  await attempt(null);
  try {
    for (const runDate of await stuckRunDates(client, args.game, today)) await attempt(runDate);
    const stale = await settleStale(client, args.game, today);
    if (stale) warn(`[question-writer] ${args.game}: ${stale} candidate(s) older than ${CATCH_UP_DAYS} days settled as stale.`);
  } catch (error) {
    warn(`[question-writer] ${args.game}: catch-up skipped (${error.message}).`);
  }
  writeReport(args.report, reports.length === 1 ? reports[0] : { runs: reports });
  if (fatal) throw fatal;
  return reports[0];
};

if (require.main === module) {
  main(process.argv.slice(2)).catch(error => { console.error(error.evidence?.reason ? `${error.message} ${error.evidence.reason}` : error.message); process.exitCode = 1; });
}
module.exports = { parseArgs, main, stuckRunDates, settleStale, CATCH_UP_DAYS, MAX_CATCH_UP_RUNS };
