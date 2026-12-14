# Category Blitz six categories — CR1.1 handoff (F1, 2026-12-06)

## For Andrew

- **What changed:** the server now refuses an answer for a category that isn't on the round's board, and scoring
  gives 0 points to any such answer already saved. This closes the "extra points for categories 7–12" hole (F1).
- **Live?** No. Committed locally on `feat/category-blitz-six-tv`, not pushed. No database change.
- **Left:** CR1.2, CR1.3, CR1.4, then Phase 4 ships the batch.
- **Needs you:** nothing.

---

## For the next agent

### 1. Next goal and scope
CR1.2 (F2, F3, F6, F8: TV board rows grow instead of overlapping; results rows keep a fixed height; tutorial art;
tagline size), per `docs/category-blitz-six-categories-tv-plan.md` §"Phase details — CR1.2". Then CR1.3, CR1.4.
Out of scope: pushing, applying the migration (Phase 4), F7 (Phase 5 real-TV check).

### 2. Starting state
Worktree `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/cbz-six-tv`, branch
`feat/category-blitz-six-tv`. Commits: Phase 1 `1a94a53c`, Phase 2 `d7b38a64`, Phase 3 `0d3b4e5d`, CR1 `52e5ed21`,
CR1.1 (this commit). **Nothing pushed.** Migration `20261207022212_…` still written, not applied. Database untouched
in CR1.1.

### 3. Decisions
- The board check uses the round's own `categories.length`, never the constant 6, so a 12-category round started
  before the deploy keeps accepting indices 6–11 (CR1 decision, tested).
- Off-board rows are written `is_unique=false, is_valid=false, invalid_reason='not_on_board', points_awarded=0`
  and left out of the points tally and session totals. They are never shown: `buildResults` only maps the round's
  categories, so no new reason/copy was needed.
- The route's 0–11 check stays as a cheap outer bound.

### 4. Files changed
- `lib/categoryBlitz.ts`: new export `CATEGORY_NOT_ON_BOARD`; `submitAnswer` selects `categories` and throws it when
  `categoryIndex >= categories.length`; `scoreRound` splits loaded rows into on-board `submissions` (scored exactly
  as before) and `offBoardIds` (one `update … in(id)` call, excluded from `pointsByUser`).
- `app/api/category-blitz/rounds/[id]/submit/route.ts`: maps `CATEGORY_NOT_ON_BOARD` to 400.
- `tests/lib.category-blitz-score-round.test.ts`: fake builder gained `upsert`; new describe "answers only for
  categories on the board (CR1.1)": reverse and standard 6-category rounds with index 8 (0 points, not in totals,
  never in an LLM prompt), `submitAnswer` rejects index 6 of 6, accepts index 5 of 6 and index 11 of 12. Three of
  these failed before the fix.

### 5. Facts and traps
- The phone (`CategoryBlitzGame.tsx` `submitAnswers`) posts only filled answers from an array sized to the round's
  categories (Phase 1), so no normal player hits the new 400.
- `grep` in this shell is a wrapper: use `/usr/bin/grep`; zsh globs `--include=*.ts` unless quoted.
- The first full `npm run test` run showed 3 failures that did not recur on a rerun (likely timeouts under machine
  load; not captured). The rerun: 664 files, 9,355 tests passed, 13 skipped.

### 6. Verified
`npx vitest run tests/lib.category-blitz-score-round.test.ts` (12 passed), full `npx vitest run` green on rerun,
`npm run lint` clean, `npx tsc --noEmit` exit 0.

### 7. Open questions for Andrew
None new. (Optional from Phase 1: trim the die hold ~0.35 s.)

### 8. Next step
CR1.2 on **Sonnet 5.5 / medium**: write its four contract tests first (plan §CR1.2), then the fixes and the
screenshot loop from a scratchpad clone with mocked routes.
