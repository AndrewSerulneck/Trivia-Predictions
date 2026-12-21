# Crowd Sourced pace & clarity — CR1.2 handoff (switched-off questions stay published)

**For Andrew:** rebuilding the game's rounds no longer drops a switched-off question's round, so switching the question
back on brings it back. Games still skip it while it's off. Nothing needs restoring: production had all 44 rounds active
when last read (2026-12-20, Phase 1), and nothing has been imported by these phases. Not pushed. Nothing needed from you.

**For the next agent (2026-12-20, Sonnet 5.5):** changed `scripts/crowd-sourced-build-boards.cjs` (builds every sheet
row; prints `off in the survey (the game skips it): …`; header says why not to filter),
`tests/scripts.crowd-sourced-boards.test.ts`, `tests/crowd-sourced-off-questions-contract.test.ts` and the "Rounds
dealt" rule in `docs/crowd-sourced-plan.md`. Both tests failed first, then passed. `npm run test` 728 files passed, 1
skipped; lint and `tsc --noEmit` clean. Dry runs only (no `--write`, no import): with the survey export, 44 playable
boards and nothing added, changed or removed. The local `data/crowd-sourced/starter-questions.csv` is stale and marks
none of the 8 off questions, so the new line didn't list them there; the test covers it. No migration, data or env
change; no screen changed. Committed on `feat/crowd-sourced-pace-clarity`. `data/crowd-sourced/boards.json` stays
untracked. Next: **CR1.3** (Opus 5.5 / high), steps in the plan; it waits on Andrew's OK. Then Ship.
