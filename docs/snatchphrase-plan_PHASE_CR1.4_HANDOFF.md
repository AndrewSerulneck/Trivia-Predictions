# Snatchphrase — CR1.4 + Phase 7 close handoff (short)

**For Andrew:** Snatchphrase stays live. The three small review fixes are in, and Phase 7 is closed as you asked; the
play check was skipped and nobody has played yet, so the usage numbers move to Phase 8 (~2026-12-14).

**What changed (2026-12-07, Claude Opus 5.5; plan named Haiku 5.5 / low for CR1.4):**
- F4: `planSnatchphraseSync` (`lib/snatchphrasePuzzleRules.ts`) returns `refused` when a file's active answer equals the
  active answer of a different slug in the bank; `scripts/sync-snatchphrase-puzzles.cjs` prints it and exits 1
  ("Nothing synced.") before any write. Test: `tests/lib.snatchphrase-shared.test.ts` ("refuses, before any write…").
- F5: `useSnatchphraseTvChannel`, `SnatchphraseScreen`, `snatchphraseCouldShow`, `getSnatchphraseScreenInput` are arrow
  consts (all used after their definitions).
- F6: `snatchphrase-flip` keyframe moved above the stinger fail-safe comment in `tailwind.config.ts`.
- Phase 7 closed: production read 2026-12-07 ~13:45 ET — `snatchphrase_bank` 400, `snatchphrase_matches` 0,
  `snatchphrase_puzzles` 0, `snatchphrase_attempts` 0. No data changed, no migration.

**Verified:** `npx tsc --noEmit` OK; eslint on touched files OK; `npx vitest run snatchphrase venue-screen venueScreen`
43 files / 470 tests passed. Full suite left to CI.

**Branch:** the original game branch (PR #82), pushed with the Phase 7 post-merge docs in one PR.

**Next:** Phase 8 (Haiku 5.5 / low, ~2026-12-14): usage + Realtime compare, plus Phase 7's waived first-evening usage.
Waiting on Andrew separately: review of the new 3–5 word puzzles (writer repo `snatchphrase/REVIEW.md`), then a second
sync.
