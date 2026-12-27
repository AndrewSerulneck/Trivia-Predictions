# Question topic stop: CR1.3 handoff (a lost reply can still be undone)

2026-12-27. Done by Opus 5.6, as the plan names. Andrew asked for this phase by name, which was its OK.

## For Andrew

If the connection drops just as you press **Stop**, pressing it again now gives the right count, and **Undo** brings the
questions back. Before, it said "Rejected 0." and Undo did nothing. **Nothing is live and no data changed.** Needed from you: an
OK for CR1.4 (the nightly forgets waiting Live questions past the newest 1,000). After that, only shipping is left.

## For the next agent (CR1.4, once Andrew OKs it)

### 1. Goal and scope

- CR1.4: plan §5 "Phase details — CR1.4" (F8). Model / effort: **Opus 5.6 / medium**. Only `readInReview` in
  `lib/question-writer/liveProcess.cjs` and `tests/scripts.live-question-candidates.test.ts`.
- Out of scope: the star cap and repeat rules, applying the migration, pushing (Phase 4).

### 2. Starting state

- Worktree `.claude/worktrees/topic-stop`, branch `feat/question-topic-stop`, local commits only, **not pushed**, no PR.
- Migration `20261226151622_question_topic_stops.sql` **not applied**: checked on production 2026-12-27 (no version row, table or
  function), then edited in place. Production was only read. Nothing to undo.

### 3. Decisions

- The box picks the new stop's id, so a repeated press is recognised. The server still picks the questions.
- **Departure from the written fix:** ids are kept per `cleanTopic(term).key`, not per typed text, so "Queen" then "the queen"
  is the same stop, as it is in the database.
- Accepted: a lost reply can't be undone if the topic was already stopped, or if he closes the box before pressing again.

### 4. Changed

- Migration: `question_topic_stop` takes `p_id uuid` first. If the active stop has that id, it returns `existed: false` and every
  row still carrying the stop's note (what Undo would restore). Another id behaves as before. An id that another topic or a
  removed stop has fails as a duplicate key and changes nothing. `question_topic_stops.id` has no default now.
- `lib/questionTopicStops.ts` `stopTopic(stopId, term, clicked, actor)`; the route's `stop` answers 400 without a UUID `stopId`.
- `components/admin/sections/StopTopicSheet.tsx`: `stopIds`, a ref holding one `crypto.randomUUID()` per topic.
- Tests: three new SQL cases, one component case, two bad-input cases for the route.

### 5. Traps

- **Phase 4 must merge `origin/main` first:** production has `20261226144208` and `20261226150239`, which this branch lacks.
- This worktree isn't linked to Supabase. Plain `supabase migration list` tries a local database; add
  `--remote=pkmxupsayzshvpirkaav`.

### 6. Verified

- The new and changed tests failed before the fix and pass after it.
- Full suite in three shards: 11,230 passed, 13 skipped. Lint and `npx tsc --noEmit` clean.
- Browser at 1280 and 390 px, dev server from this worktree (no `.env.local`), every API mocked, the first Stop's connection
  dropped: the second press sent the same id, "Stopped Queen. Rejected 2.", Undo sent both questions back. No page errors.
- **Not verified:** real Postgres and PostgREST (the SQL ran in PGlite only); `npm run build` is Phase 4's.

### 7. Open questions for Andrew

Only the OK for CR1.4.

### 8. First steps

1. Write the failing test from the plan (1,001 in review, the oldest about the candidate's subject; expect `star-cap`). The
   test's fake needs `range`.
2. Page `readInReview` with `.range()`, ordered by `created_at` descending then `id`, and remove `IN_REVIEW_LIMIT`.
3. `npx vitest run tests/scripts.live-question-candidates.test.ts`, then the full suite:
   `npx vitest run --shard=1/3 --maxWorkers=3`, with 2/3 and 3/3 beside it on a quiet machine (check `uptime`).
