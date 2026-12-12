# Admin simplification — CR-B.2 handoff (stable Live category pick; one review cap a night)

## For Andrew
- **Fixed (not live yet):** the question writer now picks each night's Live category from the categories that have
  gone longest without new questions. Categories that are behind still come up more often. Before, a small change in
  the weights could leave a category unwritten for two weeks.
- **Fixed:** when the nightly also catches up on an earlier night's questions, you still get at most 25 new Live
  questions to review that night, not 25 per run.
- **Recorded your answer:** you approve every Live question yourself (§8 Q5). Nothing approves questions without you.
  CR-B.4 sizes your nightly review for ~100–150.
- **Live?** No. It's committed on `feat/live-trivia-supply` but not pushed. It ships with Batch B.
- **Needs you:** nothing.

## For the next agent

### 1. Next phase
**CR-B.3** (Sonnet 5.5 / medium): the runway counts what is served (F3), repeats from `venue_question_warnings` (F4),
the banner ✕ (F5), and the stuck list skips conversions (F6). Plan §6 "CR-B.3". Then CR-B.4 (Opus 5.5 / high,
time-critical: Garden State's unseen questions run out ~2026-12-24), CR-B.5 (Sonnet 5.5 / medium), Ship-B. Out of
scope: Batches C–D.

### 2. Starting state
- Branch `feat/live-trivia-supply`, local commits on top of `origin/main` (`6390fd23` = PR #90): Phase 7
  (`a8153212`), CR-B (`7cde5ced`), CR-B.1 (`6e1f71de`), CR-B.2 (this commit). **Nothing pushed**; Ship-B pushes the batch.
- No migrations, no data changes, no env vars. Production was only read (one scratch script, below).
- The working tree has many untracked `… 2.ts` / `… 2.tsx` / `… 2.md` files (macOS duplicate copies, not from this
  work). They make 9 tests in 5 contract files fail (`catchphrase-contract`, `crowd-sourced-nights-contract`,
  `crowd-sourced-server-contract`, `crowd-survey-contract`, `prize-sweep-ownership-contract`), because those tests
  find two copies of a file. Don't commit or delete them; that's Andrew's call. CI on a clean checkout doesn't see them.

### 3. Decisions
- §8 Q5 answered 2026-12-11: Andrew approves every Live question ("Yes, I want to approve all questions myself"). D12
  stands; recorded on D12 and §8 Q5. CR-B.4 step 4 updated.
- The pick follows the plan exactly: score = weight × whole UTC days since last written; never written = 10,000;
  highest wins; ties go by list order. With all weights 1 it's "least recently written", which is the old plain
  rotation.
- Review room counts only regular/Current Events items waiting (`report.waiting`), not conversions. Conversions were
  never capped (Phase 4e), and that's unchanged.

### 4. Files
- `lib/question-variety/slots.cjs` (+ `.d.cts`): `pickLiveCategory(categories, weights, lastWritten, today)`;
  `nightPlan(game, categories, today, weights, lastWritten)` (5th arg new; Map or object category → ISO day).
  `weightedRotation` deleted (no other user). `weightOf` clamps weights 1..`LIVE_MAX_WEIGHT` (3).
- `lib/question-writer/brief.cjs` (+ `.d.cts`): `readLiveLastWritten(client, today, warn)`: one read of
  `question_candidates` with `select('run_date, category:slot->>category')`, `game = live`, `slot->>kind is null`,
  `run_date` ≥ today − 30 and < today, newest first, `limit(1500)` (`LIVE_HISTORY_DAYS`, `LIVE_HISTORY_LIMIT`). It
  returns a Map of category → latest day; on error, an empty Map plus a warning. `buildBrief` calls it for Live only.
- `app/api/question-writer/brief/route.ts`: comments only.
- `lib/question-writer/liveProcess.cjs`: `processLiveDay({ reviewRoom })` (default `LIVE_DAILY_REVIEW`, clamped 0..25)
  replaces the constant in the daily-target check.
- `scripts/process-question-candidates.cjs`: `main` tracks `waitingTonight` (also from a failed run's
  `error.report`) and passes `reviewRoom = 25 − waitingTonight` to each Live run. Speed gets no `reviewRoom`.
- Tests: `tests/lib.question-variety.test.ts` ("weighted Live pick": plain rotation, never-written order, same-day
  stability, the 42-night drift simulation, nine categories), `tests/lib.question-writer.test.ts` (history read
  shape, fallback, Current Events night, weighted brief; `fakeClient` gained `history` / `failHistory`),
  `tests/lib.question-variety-seasonal.test.ts` (the year loop feeds Live picks back as history),
  `tests/scripts.live-question-candidates.test.ts` (room 5 → 5 waiting, 3 `daily-target`; room 0 → 0),
  `tests/scripts.question-candidates-catch-up.test.ts` (rooms 25 → 5 → 2; Speed none).
- Docs: plan status line, phase table, F2/F7 rows, CR-B.2 Done note, Phase 7 note, §9 rule, D12, §8 Q5, CR-B.4 step 4;
  `docs/speed-trivia-backlog-and-quality-plan.md` (stale `weightedRotation` reference).

### 5. Facts and traps
- **The plan's suggested test didn't fail on the old code at first.** With weights changing every 4 days starting on
  day 0, the old rotation happened to pass. Starting 9 days into the weight cycle (`(d + 9) / 4`) reproduces F2: the
  old code left category D unwritten on nights 9–20 (14 in a row). The new code's longest gap is 6. Verified by
  swapping in `git show HEAD:lib/question-variety/slots.cjs` and copying the new file back (never `git checkout`).
- **Cold start:** with no history, the first nine nights go through every category once, heaviest first. Only then do
  weights take effect. Production always has history, so this only matters in tests and after a 30-day writer outage.
- **History size vs CR-B.4:** 552 rows in the 30-day window today (~40 a night × ~14 nights with batches). At CR-B.4's
  ~100–150 a night, 30 days is 3,000–4,500 rows. That's over the 1,500 limit, and the newest-first read would drop
  the oldest nights, so a category written only then would look never written and jump to the top. CR-B.4 step 4
  now says to raise the limit or shorten the window (one row per category per night would also do, e.g. an RPC
  with `distinct on`).
- Production, read-only on 2026-12-11: latest per category is Television 12-10, Sports 12-09, Science & Tech 12-08,
  Music 12-07, Movies 12-06, History & Government 12-05, Geography 12-04, Current Events 12-02, Art, Literature and
  Comics 11-24. Tonight's pick is Art, Literature and Comics (score 17 beats Science & Tech 3 × 3 = 9), with the
  Phase 7 weights or without. That's correct: the missing 12-03 run skipped it.
- PostgREST aliasing `category:slot->>category` works in production (checked).
- `npx tsc --noEmit` shows 2 errors only in `.next/dev/types/validator.ts`: stale types for routes Phase 5 deleted, in
  Andrew's running dev server's generated folder. Source is clean. Don't run `next typegen` while his dev server is up.

### 6. Build, run, test
- `npm run test`: 9,728 passed; 9 failed, all from the `… 2.*` duplicates (section 2). The five touched test files:
  108/108 pass.
- `npm run lint`: clean (only the usual Babel size note for `lib/sportsBingo.ts`).
- `npx tsc --noEmit`: clean outside `.next/dev` (section 5).
- Production check script (read-only): `node --env-file=.env.local <scratch>/hist.cjs`. It calls
  `brief.readLiveLastWritten` with the service client and prints the map, the row count and tonight's pick.
- Unverified until Ship-B: the real nightly with a catch-up run (rooms are unit-tested only), and the writer repo
  receiving the new category (the brief shape is unchanged, so the writer repo needs nothing).

### 7. Open questions
None new. §8 Q1–Q2 are still open and don't block this batch.

### 8. First steps for CR-B.3
Read plan §6 "CR-B.3", `lib/liveTriviaRunway.ts`, `components/admin/sections/QuestionInventoryAlert.tsx`,
`lib/questionWriterStuckRuns.ts`. Write the failing tests first (served-use count from `trivia_session_questions`
joined through `trivia_schedules`, paged; repeats from `venue_question_warnings`; ✕ hides until reload; conversions
excluded from the stuck list). Model / effort: Sonnet 5.5 / medium.
