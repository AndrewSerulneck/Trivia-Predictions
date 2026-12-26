# Question topic stop: CR1 handoff (code review of Phases 1–3)

2026-12-26. Done by Opus 5.6 / high, as the plan names.

## For Andrew

The review found **8 things to fix**, one of which would have stopped the feature working at all: on the real database, **Too much
of this** could never load its count, so Stop would never have switched on. The earlier tests used a stand-in database that
couldn't show this. The fix is one line and I tried it on the real database (reading only).

The others are smaller: a list that could lock up, a retry that did nothing, a few wrong matches (stopping "1984" also rejected
"1984 Summer Olympics"), an Undo that could fail on a weak connection, and the nightly forgetting your oldest waiting questions
once more than 1,000 are waiting (629 today).

No kept or published question can be rejected by a stop. **Nothing is live and no data changed.**

**Needed from you:** an OK to do the four fix phases, CR1.1 to CR1.4, before shipping. I recommend all four.

## For the next agent (CR1.1, once Andrew OKs it)

### 1. Goal and scope

CR1.1 fixes F1, F2 and F3: plan §5 "Phase details — CR1.1". Out of scope: matching (CR1.2), SQL (CR1.3), the nightly (CR1.4),
applying the migration, pushing (Phase 4). CR1.2–CR1.4 don't depend on CR1.1 or on each other.

### 2. Starting state

- Worktree `.claude/worktrees/topic-stop`, branch `feat/question-topic-stop`, from `origin/main` `6c54a3f6`. Local commits: the
  plan, Phases 1–3 (last `c48d7d88`) and this review (docs only). **Not pushed.** `node_modules` is in place.
- **Migration `20261226151622_question_topic_stops.sql` is not applied.** Production was only read.
- An untracked older copy of the plan sits in the main folder's `docs/`. The branch copy is the current one.

### 3. Decisions made here

| Decision | Why |
|---|---|
| CR1.3 edits the unapplied migration instead of adding one | It has never run anywhere but in tests; a second migration would only correct the first |
| The box supplies the stop's id | It makes a retry recognisable with no new column; the server still chooses the questions |
| Stopping a topic during the nightly run is accepted | At worst one question arrives that a second press clears |
| F8 stays in this plan though the code is older | This plan raises the inflow that makes it happen |

### 4. Files changed

Only `docs/question-topic-stop-plan.md` (status, phase table, CR1 findings and phase details, Phase 4 steps 0 and 4) and this note.

### 5. Facts and traps

- F1, production, read-only: the select as written returns `PGRST201`. With
  `speed_trivia_review_marks!speed_trivia_review_marks_row_id_fkey(...)` it returns 200 and one object per row. The Live read works.
- The API returns at most 1,000 rows whatever `limit` asks for (asked for 1,500, got 1,000).
- Read production over the API with a small script outside the repo and
  `node --env-file=/Users/andrewserulneck/Documents/Trivia-Predictions/.env.local <script>`. Never print the values.
- Checked and fine: the reject's row rules and lock order; Undo of a Needs a look question; `pr_open` questions aren't counted
  twice (tags are written on merge); a failed memory read; admin checks on both methods of the route; the avoid list's order.

### 6. Verified

- F2, F3 and F7 each reproduced with a throwaway test, since deleted. The plan describes each one, to be written first.
- F4, F5 and F6 reproduced by calling `matchesTopic`. The F4 and F5 fix passes the 10 existing matching tests; over the 8,361
  bank questions, every match it drops was read and was wrong (The Who 7, "It" 19, "Friends" 1).
- F8 is from reading the code plus today's count.
- The feature's 10 test files pass (226 tests). The full suite, lint and typecheck weren't rerun: no code changed.
- **Not verified:** the SQL functions on real Postgres (only PGlite), and the F6, F7 and F8 fixes, which are designs.

### 7. Open questions for Andrew

OK to do CR1.1–CR1.4?

### 8. First steps

1. Read plan §5 "Phase details — CR1.1" and write its three tests; each must fail.
2. Fix, run the tests, lint and typecheck, commit locally, write `docs/question-topic-stop-plan_PHASE_CR1.1_HANDOFF.md`.
3. Model / effort: **Sonnet 5.6 / medium**.
