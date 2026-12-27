# Question topic stop: CR1.4 handoff (every waiting question counts)

2026-12-27. Done by Opus 5.6, as the plan names. Andrew asked for this phase by name, which was its OK.

## For Andrew

The nightly check now looks at every Live question waiting for you, however many there are. Before, it would have forgotten
the oldest ones past 1,000 and let repeats of them through. 623 are waiting now, so nothing was missed yet. **Nothing is live
and no data changed.** All the review's fixes are done; only shipping is left. Nothing is needed from you.

## For the next agent (Phase 4: ship)

1. **Goal and scope.** Plan §5 "Phase 4 — ship", steps 0 to 5. No new features. Phase 5 (the 7-night check) is separate.
2. **Starting state.** Worktree `.claude/worktrees/topic-stop`, branch `feat/question-topic-stop`, local commits only, **not
   pushed**, no PR. Migration `20261226151622_question_topic_stops.sql` was **not applied** when CR1.3 checked on 2026-12-27.
   Production was only read in this phase. Nothing to undo.
3. **Decisions.** Phases 1–4 and CR1.1–CR1.4 ship as one push and one PR. The star cap and repeat rules are unchanged.
4. **Changed.**
   - `lib/question-writer/liveProcess.cjs` `readInReview`: pages of 1,000 (`PAGE`) with `.range()`, newest first, then `id`,
     until a short page. `IN_REVIEW_LIMIT` is gone.
   - `tests/scripts.live-question-candidates.test.ts`: the fake client now sorts, pages, returns at most 1,000 rows, and
     shuffles tied rows between pages. One new test (1,001 waiting) covers the star cap and the repeat check.
5. **Traps.**
   - **Merge `origin/main` first:** production has `20261226144208` and `20261226150239`, which this branch lacks, and
     `supabase db push` refuses without them.
   - This worktree isn't linked to Supabase: add `--remote=pkmxupsayzshvpirkaav` to `migration list`, `db query` and `db push`.
   - Apply the migration **before** the merge: the merged nightly throws without `question_writer_memory`.
   - Never run `npm run build` and `npx tsc --noEmit` at the same time.
6. **Verified.** The new test failed before the fix, and fails again if the `id` order is removed. Full suite: 11,231 passed, 13
   skipped. `npm run lint` and `npx tsc --noEmit` clean. The same query, run read-only on production in pages of 250, returned
   all 623 waiting questions once each. Cost: about 1 MB more read a night per extra 1,000 waiting questions, no API spend.
   **Not verified:** a real nightly run with more than 1,000 waiting; the migration on real Postgres (PGlite only);
   `npm run build` (Phase 4).
7. **Open questions for Andrew.** None.
8. **First steps.** `git fetch origin && git merge origin/main`, rerun the tests, then plan §5 Phase 4 from step 1. To run the
   suite faster on a quiet machine (check `uptime`): `npx vitest run --shard=1/3 --maxWorkers=3`, with 2/3 and 3/3 beside it.
