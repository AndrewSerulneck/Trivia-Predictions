# Pick 'Em TV channel, Phase 8.1 handoff, 2026-12-26

**For Andrew:** the countdown now matches the game the code opens, college games can't be picked when their spreads are
missing, and the score message can't say "0% here picked KC". Nothing is live.

**Changed (R1, R2, R3, R6):** `lib/tvPickEmBoard.ts` (`pickLockOf` and `picksStillOpen` take `pickGame`; the ticker fallback
is gone; `detectScoreFlashes` checks the side's number of picks), `components/venue-screen/TvPickEmBoard.tsx` (passes
`pickGame`), `lib/tvPickEmReads.ts` (`collegeGamesWithoutLine` takes `timeZone`: unreadable spreads close college games,
otherwise only a same-day line does), `lib/venueScreenCarousel.ts` (passes it), and the two `tests/lib.tvPickEm*` files.

**Verified:** the new tests fail on the old code and pass now; `npm run test` (11,167 passed, 13 skipped), lint and
`tsc` are green; `test:god-mode-join` not re-run (no join code touched). In a browser with mock data (scratch copy, no
secrets): NFL code → "Picks lock in 4h 59m" beside an NBA game locking in 12:40; `pickem` code → "12:38"; NFL locked →
"Scan to play", no line. R2, R3 and R6 are covered by tests only. Not seen on a real TV (Phase 10).

**State:** branch `feat/tv-pickem-channel`, worktree `.claude/worktrees/tv-pickem`, this commit, not pushed. The migration
`20261226150239_tv_scan_counts.sql` is still not applied.

**Next:** Phase 8.2 (Opus 5.6 / high), after Andrew's OK: read the plan's Phase 8.2 section, write its tests first, then
`lib/tvPickEmPrize.ts` and `lib/tvPickEmReads.ts`. Phase 9 waits on it.
