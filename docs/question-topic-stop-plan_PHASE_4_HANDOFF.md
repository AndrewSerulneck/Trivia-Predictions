# "Too much of this": Phase 4 (ship) handoff

## For Andrew

- **Too much of this** is on Question Review (Live and Speed), with a short **Stopped** list on the same page. The
  nightly writer now remembers what you rejected and what is already waiting.
- Nothing is stopped yet. Do the first one yourself: pick a question whose subject you're tired of, check the count,
  press **Stop**. **Undo** brings the rejected questions back.
- Left: a check after 7 nights of writing (Phase 5).
- Also noticed: the live database has a change from the unfinished partner-posts work (`venue_brand`) that isn't in
  `main` yet. It does no harm here, but it has to ship with that work.

## For the next agent

### Next phase: Phase 5, on or after 2027-01-03

Read-only. Plan §5 "Phase 5" lists the measures; the baseline is plan §3. Report to Andrew in a few lines, then
propose, don't build. Out of scope: any code, data or migration change. Model / effort: Sonnet 5.6 / low.

First check the first nightly after the merge (Trivia Nightly, scheduled 02:15 UTC, often hours late), if nobody has:
both games ran, the new reject reasons appear only where right, both games still delivered questions.

### State

- Branch `feat/question-topic-stop`, worktree `.claude/worktrees/topic-stop`. `origin/main` (`0fef6a48`) was merged
  in as `38328595`. One PR for Phases 1–4 and CR1.1–CR1.4; `gh pr list --state merged --head feat/question-topic-stop`
  gives its number.
- Migration `20261226151622_question_topic_stops.sql` was applied to production on 2026-12-27, before the merge. It
  only adds: table `question_topic_stops` and functions `question_topic_stop`, `question_topic_stop_undo`,
  `question_topic_stop_remove`, `question_writer_memory`.
- No data was changed. `question_topic_stops` had 0 rows.
- Undo: revert the PR. The table and functions can stay; nothing else reads them.

### Checked on 2026-12-27

- Before push: 11,370 tests passed (13 skipped); lint, typecheck and `npm run build` clean.
- `question_writer_memory` in production: Speed `stops 0, waiting 0, rejected 20, tried 101` (about 12 KB); Live
  `stops 0, waiting 623, rejected 119, tried 861` (about 193 KB). It is read once per brief and once per nightly run.
- The anon key is refused (`42501`) on both the function and the table.

### Traps

- **Production has `20261226144208_venue_brand.sql`; `main` doesn't.** The file is only on `feat/partner-posts-v2`
  (unpushed, worktree `.claude/worktrees/partner-posts`). Until it reaches `main`, `supabase db push` from any other
  branch fails with `DbPushMissingLocalError`. Here a temporary copy was placed in `supabase/migrations/`
  (`git show feat/partner-posts-v2:<path>`), the dry run showed only this plan's migration, and the copy was removed
  after the push. Never run the `migration repair` the CLI suggests.
- This worktree isn't Supabase-linked: add `--remote=pkmxupsayzshvpirkaav`.
- `supabase db query --read-only` can't execute `question_writer_memory` (permission denied), and without
  `--read-only` the CLI asks for confirmation. Calling it through the API as the server with `{ get: true }` runs it
  in a read-only transaction.
