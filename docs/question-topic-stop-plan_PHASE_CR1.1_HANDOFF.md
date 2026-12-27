# Question topic stop: CR1.1 handoff (the box works)

2026-12-26. Done by Sonnet 5.6, as the plan names.

## For Andrew

Three review fixes are in: **Too much of this** can now load its count on the real database, tapping a topic again retries a
failed count, and stopping a topic no longer locks the other list if you were editing there. **Nothing is live and no data
changed.** Needed from you: an OK for CR1.2–CR1.4 (matching, undo after a lost reply, the nightly's 1,000 limit).

## For the next agent (CR1.2, once Andrew OKs it)

### Scope and state

- CR1.2: plan §5 "Phase details — CR1.2" (F4, F5, F6; only `lib/question-variety/topics.cjs` and its test). Model / effort:
  **Opus 5.6 / medium**. Out of scope: SQL (CR1.3), nightly (CR1.4), applying the migration, pushing (Phase 4).
- Worktree `.claude/worktrees/topic-stop`, branch `feat/question-topic-stop`, local commits only, **not pushed**.
  Migration `20261226151622_question_topic_stops.sql` **not applied**. No production data touched.

### Changed

- `lib/questionTopicStops.ts`: the Speed read names `speed_trivia_review_marks_row_id_fkey` in its embed (F1).
- `LiveReviewList.tsx`, `SpeedReviewList.tsx`: the edit draft is dropped when a stop rejects its row, or a reread no
  longer holds it (F2). An edit on an untouched row survives a stop.
- `StopTopicSheet.tsx`: an `attempt` counter in the preview effect (F3).
- Tests: 5 added in `tests/api.admin.stopped-topics.test.ts` and `tests/components.question-review-lists.test.ts`; all
  failed before the fixes.

### Verified

- The two Question Review component tests for One at a time, the list tests and the API test: 86 pass. Lint and
  `tsc --noEmit` clean.
- Full suite: not green in one run on this machine (load average over 20). Two runs failed in different, mostly unrelated
  files with timeouts; every failing file passed when run alone (110 + 101 tests). Rerun it on a quiet machine before Phase 4.
- Browser, 1280 and 390, `next dev -p 3137` from the worktree (no `.env.local`), every API mocked: failed count then retry,
  stop while editing on the other tab. No page errors.
- F1's select was tried read-only on production during CR1; Phase 4 step 4 checks it live.
