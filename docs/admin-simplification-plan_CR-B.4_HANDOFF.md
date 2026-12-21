# Admin simplification — CR-B.4 handoff (Live writing follows the no-repeat floor)

## For Andrew
- **What changed (not live yet):** the question writer now asks for about **205 Live questions a night** instead of 24,
  spread over every category (Science & Tech first, since Garden State has only 34 of those left). That's sized so
  about 100 a night get published, which is what Garden State uses.
- **Your part:** about **130 Live questions a night** to review (up to 150). You still approve every one; nothing is
  approved without you.
- **Publish is now nightly:** whatever you kept goes to the game that night (was weekly). Still no Vercel build.
- **Cost:** about **+$3 a month** in OpenAI checks. The writer's private GitHub repo uses ~15 minutes a night instead of
  ~8 (inside the free allowance unless other private repos use a lot; worst case ~$1–2 a month). ChatGPT plan: plenty
  of room.
- **Database:** one change applied to production: a Live batch may now hold up to 250 questions (was 40). Nothing
  else changed; the live site keeps working as before.
- **Heads-up:** Garden State's Science & Tech will likely run out before this ships (≈1–2 game nights left); the game
  then draws it less often. The rest of its 1,200 unseen questions last to ~12-24, so Ship-B should land by ~12-17.
- **Also fixed:** the CR-B.3 commit had accidentally included 138 of your Finder " 2" copies. They're untracked again
  (still on your disk, untouched).
- **Needs you:** nothing now. Ship-B needs nothing either.

## For the next agent

### 1. Next phase
**CR-B.5** (Sonnet 5.5 / medium): Admin Trivia Questions → Live list and categories read `trivia_questions`, not the
bundle (plan §6 "CR-B.5", finding F12). Then **Ship-B** (Sonnet 5.5 / medium): push this branch, one PR, CI, merge;
**and** push + merge the writer repo branch `live-floor-pace` (see §2). Out of scope: Batches C–D.

### 2. Starting state
- Main repo branch `feat/live-trivia-supply`, unpushed, on `origin/main` `6390fd23`: Phase 7 `a8153212`, CR-B
  `7cde5ced`, CR-B.1 `6e1f71de`, CR-B.2 `af0f1ca9`, CR-B.2 handoff `d8ad4801`, CR-B.3 `c587a65c`, untrack Finder copies
  `bafd23f8`, CR-B.4 (the commit after `bafd23f8`; `git log --oneline -3`).
- **Migration `20261212043146_question_writer_live_batch_size.sql` is applied to production** (2026-12-12 ~04:40 UTC):
  `question_writer_receive` takes Live ≤ 250 items / 512 KiB (Speed 40 / 64 KiB unchanged) and
  `question_writer_runs_received_check` is now `0..250` for Live, `0..40` for Speed. Grants unchanged (service_role
  only). Verified without writing: a malformed call still returns `invalid-writer-post`. Undo (only if needed): a new
  migration restoring the body of `20261120151403` and `check (received between 0 and 40)`; safe only while no Live run
  has `received > 40`.
- **Writer repo** `~/Documents/hightop-question-writer` (private `AndrewSerulneck/hightop-question-writer`): local branch
  `live-floor-pace`, commit `2803b0f`, unpushed. Its `day.mjs`, `write.mjs`, `README.md`,
  `.github/workflows/write-questions.yml` are byte-identical to `tools/question-writer/` here.
- **Ship-B order:** merge the writer repo branch first (it's harmless with today's 1-prompt brief), then the main PR.
  If the main PR deploys first, the writer runs ~9 Live prompts one at a time (~30 min) inside its old 40-minute
  timeout: tight but workable.
- No env vars added. GitHub repo variables unchanged (`QUESTION_WRITER_LIVE_MAX_DOLLARS` is unset, so the new $0.50
  default applies; `WRITER_CONCURRENCY` unset → 3).

### 3. Decisions (and why)
- **Measured, then built** (step 1). The ask reaches the floor, so no stop. Numbers in §5.
- **One post a night, several prompts:** the plan allowed several batches; I kept one batch (one `question_writer_runs`
  row, one idempotent retry, catch-up and stuck detection unchanged) and split the *writing* into prompts of ≤ 40.
  That needed the size migration instead of a multi-batch table change.
- **Split by need = floor + max(0, floor − pace)**, not by gap alone: a category at its floor still needs its floor's
  worth each night; gap-only would starve it and oscillate. Total = ceil(Σ floors ÷ 30 ÷ keep rate) as planned.
- **Order:** below floor → soonest run-out at any active venue (runway `monthsLeft`) → `pickLiveCategory`. That puts
  Science & Tech first today. Order matters only if a run dies part-way.
- **Current Events keeps 5 a night** (`LIVE_CE_ASK`): it has no floor (not offered yet), and 5 is its old average
  (40 every ~9 nights). Same web-search prompt.
- **Review cap 150** (`LIVE_DAILY_REVIEW`, Andrew's §8 Q5 upper bound); `deliverTotal` = min(150, asked). With ~65%
  passing the automatic checks, ~133 wait a night, so the cap rarely binds; the ask sets the pace.
- **Keep rate** = kept ÷ decided over nights 17 to 3 days ago (Andrew has decided them by then); waiting and skipped
  rows are left out; < 50 decided or a read error → 0.45; clamped 0.2–0.9.
- **No runway → old plan** (one category of 40): a runway failure never asks 240.
- **Publish nightly** whenever anything is kept; `LIVE_PUBLISH_LIMIT` 200 (`live_candidates_publish_claim`'s max).
- D12 unchanged: nothing sets `keep` (test extended).

### 4. Files
- `supabase/migrations/20261212043146_question_writer_live_batch_size.sql` (applied).
- `lib/question-variety/slots.cjs` (+ `.d.cts`): `LIVE_PROMPT_MAX` 40, `LIVE_MAX_ASK` 240, `LIVE_CE_ASK` 5,
  `LIVE_DAILY_REVIEW` 150, `LIVE_KEEP_RATE`, `liveKeepRate`, `liveAskPlan`, `orderLiveCategories`;
  `nightPlan(..., pace)` 6th arg; `chooseSlots` honours `ask.byCategory`.
- `lib/question-writer/brief.cjs` (+ `.d.cts`): `livePaceFromRunway`, `readLiveKeepRate`, `chunkSlots`;
  `readLiveLastWritten` per-category `limit 1` reads; `buildBrief({ livePace })`; Live briefs carry `ask`.
- `app/api/question-writer/brief/route.ts`: passes `liveWeights` and `livePace` from one runway load.
- `lib/question-writer/rules.cjs` (+ `.d.cts`): `LIVE_MAX_ITEMS` 250, `LIVE_MAX_POST_BYTES` 512 KiB, `maxItemsFor`.
- `lib/question-writer/candidates.cjs`: per-game item cap; `app/api/question-writer/candidates/route.ts`: 512 KiB cap
  before parsing, 64 KiB for Speed after.
- `lib/question-writer/liveProcess.cjs`: reads ≤ `LIVE_MAX_ITEMS` received; budget default $0.50.
- `lib/liveTriviaAutoPublish.ts` (no `lastImportAt`, no `AUTO_PUBLISH_DAYS`), `app/api/cron/live-trivia-publish/route.ts`
  (no `everyDays`), `lib/liveTriviaReview.ts` (`LIVE_PUBLISH_LIMIT` 200, slug check in reads of 50).
- `.github/workflows/trivia-nightly.yml`: step "Live Publish"; Live budget default 0.50.
- `tools/question-writer/day.mjs` (+ `.d.mts`): `writeDay({ concurrency })`, `runPool`; `write.mjs`:
  `WRITER_CONCURRENCY` (1–4, default 3); workflow timeout 60; README row.
- Tests: `tests/lib.question-writer.test.ts` ("Live ask from the floors (CR-B.4)", batch-size test, history read
  shape), `tests/question-writer-sql.test.ts` (250/41), `tests/api.question-writer.test.ts` (Live 413s),
  `tests/scripts.live-question-candidates.test.ts` (150 cap, no keep), `tests/scripts.question-candidates-catch-up.test.ts`,
  `tests/lib.question-variety.test.ts`, `tests/lib.live-trivia-auto-publish.test.ts` (nightly),
  `tests/tools.question-writer-grade.test.ts` (concurrency, login stop).
- Docs: plan status line, phase table, §5 cost, CR-B.4 Done note, §9 Live writing rule.

### 5. Facts and traps
- **Measurements (2026-12-11, read-only):** writer runs 11-27…12-10: Live 24 items ≈ 40k tokens (write + grade), ~3
  min; Speed 16 ≈ 130k. Keep rate nights 11-26…12-10: 131 published of 286 decided (46%); production
  `readLiveKeepRate` today: 0.455. Runway floors (per month): Art 360, Geography 340, History 315, Movies 360, Music
  345, Science & Tech 345, Sports 335, TV 330 (Σ 2,730); pace 12–115. Garden State unseen: Science & Tech 34, Art 106,
  Sports 142, TV 146, Movies 159, Music 160, History 214, Geography 227.
- **ChatGPT headroom** was inferred from Andrew's laptop Codex session log (`~/.codex/sessions/2026/10/29/…`,
  plan_type `plus`): 330k tokens = 1% of the 5-hour window, 0% of the week. The writer repo has its own login (README
  says Pro); either way ~550k tokens a night is small. Not measured on the writer's own account; Ship-B's first night
  will show a "usage limit" error in the writer log if wrong.
- **Writer run 2026-12-11 failed with a GitHub internal error** (no log): Speed posted 16, Live posted nothing for
  12-11. Not our code; the catch-up can't help (no batch).
- **`supabase db push` is blocked by Andrew's untracked `* 2.sql` copies.** Never `--include-all`. Workaround (as Phase
  6): copy `supabase/config.toml`, `supabase/.temp/` and the migrations without `* 2*` to a scratch dir, then
  `supabase db push --dry-run --workdir <dir>` and `supabase db push --workdir <dir> --yes`.
- **CR-B.3's commit had tracked 138 Finder copies** (`git add -A` picked up Andrew's untracked files). `bafd23f8`
  untracked them with `git rm --cached` (files stay on disk). Stage files by name, never `git add -A` here.
- **PostgREST returns ≤ 1,000 rows** per request: the old history read would have broken at this volume.
- **`server-only` in scratch scripts:** stub it via `Module._resolveFilename` and `require('tsx/cjs')` from a file in the
  repo root, run with `node --env-file=.env.local`, then delete the file.
- Remainder split gives categories with 0 first, then the largest remainders; with ≥ 8 slots every category with a
  floor gets ≥ 1.

### 6. Build, run, test
- `npm run test`: 9,741 passed, 9 failed (all from Andrew's untracked `… 2.*` copies: snatchphrase-contract ×4,
  crowd-sourced-nights ×2, crowd-sourced-server, crowd-survey, prize-sweep-ownership; same as CR-B.3; CI doesn't see
  them). `npm run lint` clean. `npx tsc --noEmit` clean outside `.next/` (stale generated types).
- Tests failed first: swapped in the `HEAD` versions of the seven changed source files by copy (never `git checkout`):
  14 new/changed tests failed, then passed on the new code. The SQL test failed without the migration.
- Production check (read-only): built tonight's Live brief with the service client and the real runway: 205 slots, 9
  prompts (Science & Tech 27, Art 26, Movies 28, Sports 23, TV 22, Music 24, Geography 26, History 24, Current Events 5),
  keep rate 0.455, all prompts ~8 KB.
- Unverified until Ship-B: the real writer run with 9 prompts (time, tokens, quality of 9 smaller prompts), the
  nightly processing ~205 candidates within its $0.50 cap, a ~100-question Publish PR and its Sync Live Trivia run.

### 7. Open questions
None new. §8 Q1–Q2 still open (Batch D).

### 8. After Ship-B (plan step 7)
Report daily for the first week: asked, kept, published, Garden State unseen per category (read `question_candidates`
by `run_date` and the runway). Stop and tell Andrew if Garden State's unseen keeps falling. Check the writer's Actions
run time (~15 min expected) and its log for "usage limit".
