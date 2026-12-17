# Admin simplification — CR-B.6 handoff (subject stats in chunks)

**For Andrew:** The nightly's Live step failed because a big batch asked the database about more than 200 subjects at
once. It now asks in groups of 200 or fewer, and a database error now says why in the Actions log. No database or
data change. Live once the PR merges; the next nightly shows whether it worked.

## For the next agent
- **Scope done:** F13 only. Out of scope: Ship-B (already live), Batches C–D.
- **Branch:** `fix/live-subject-stats-cap-2` from `origin/main` (worktree `.claude/worktrees/subject-stats`), plan commit
  cherry-picked from `48b9f76b`, one fix commit. Old branch `fix/live-subject-stats-cap` is stale (based on an old main); ignore it.
- **Files:** new `lib/question-writer/subjectStats.cjs` (`subjectStats`, `SUBJECT_STATS_MAX_KEYS = 200`), used by
  `liveProcess.cjs` and `process.cjs`; `lib/speed-trivia-uniqueness/runtime.cjs` `rpc()` puts `{ rpc, reason }` in the
  `AdmissionError` evidence (code and message unchanged); `scripts/process-question-candidates.cjs` adds `detail` to the
  report and prints the reason. `speedTriviaError` (`lib/speedTriviaAdmission.ts`) sends only `matchedRowIds` to the browser, so the reason stays server-side.
- **Tests:** new chunk test in `tests/scripts.live-question-candidates.test.ts`; both mocks now reject > 200 keys.
- **Recovery of stuck batches 12-13 / 12-14:** default (a), do nothing; the next nightly processes them up to the 150 cap. Andrew did not choose (b).
- **Check after the next nightly:** `gh run list --workflow "Trivia Nightly" --limit 1` green; report artifact has no `fatal`, `waiting` > 0; no `received` live rows left for 12-13 / 12-14.
- **Unverified:** the real nightly (needs production secrets).
