# Snatchphrase — CR1.2 handoff (timed leaderboards)

Written 2026-12-07 by Claude Sonnet 5.5 (medium), as the plan names.

**Summary for Andrew:** Snatchphrase points now count on the Today / Week / Month / Year leaderboards. Not live and not
pushed. Nothing needed from you except an OK for CR1.3.

**For the next agent**
- **Changed:** `lib/leaderboard.ts` (`snatchphrasePromise` in `getSourceLeaderboardForVenue`: "all" games only, only
  with `NEXT_PUBLIC_SNATCHPHRASE_ENABLED` on; credited solves by `solved_at`); `tests/lib.leaderboard.test.ts` (new case,
  seen failing first; mock gained `not()`); `tests/snatchphrase-contract.test.ts` (the "no direct table read" rule now
  allows exactly this read of `winner_user_id, points_awarded`); `docs/snatchphrase-plan.md` (status, CR1.2, standing
  rules).
- **Cost:** one indexed read (`snatchphrase_puzzles_venue_solved_idx`, max 5,000 rows) per timed "all games"
  leaderboard load, only with the switch on. No new requests, crons or polls.
- **Verified:** `npm run test`, `npm run lint`, `npx tsc --noEmit` from the worktree. Not run against a real database
  (migrations still unapplied; Phase 7). Out of scope: a "Snatchphrase" game-filter entry (ask Andrew if wanted).
- **State:** worktree `.claude/worktrees/snatchphrase`, branch the original game branch (PR #82), committed locally, not pushed (one
  PR in Phase 7).
- **Next:** CR1.3 (Sonnet 5.5 / medium), after Andrew's OK. First step: the failing case in
  `tests/lib.snatchphrase-live.test.ts` (`docs/snatchphrase-plan.md` §"CR1.3").
