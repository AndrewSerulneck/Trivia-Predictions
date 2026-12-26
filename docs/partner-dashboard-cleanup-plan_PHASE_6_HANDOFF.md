# Partner Dashboard cleanup, Phase 6 handoff (Game Results, 2026-12-25)

## For Andrew

"Results" is now **Game Results**. The list shows only the date, the game and who won. Two games on one day also show
their start times. Tapping a game still opens its scores and the prizes won at it, and "Find a player" shows only when
more than 10 people scored. **Not live yet.**

**Your call:** Phases 3–6 can ship now, without Alerts. That also gets the live wrong-password fix out (a wrong current
password sends the partner to sign in). The catch: **weekly prize winners would not appear anywhere on the dashboard**
until the Alerts bell ships (Phases 7–8), and the bell starts empty (P15), so winners from before it are never listed.

## For the next agent: Phase 7, Alerts engine (Opus 5.6 / high)

**Goal and scope:** plan §"Phase 7". Out of scope: the bell (Phase 8), payment alerts and emails (Phase 9).

**Starting state:** worktree `.claude/worktrees/partner-cleanup`, branch `feat/partner-dashboard-cleanup` from
`origin/main` `a8989756`. Local commits for Phases 1 and 3–6; nothing pushed, no upstream. No data, env, database or
Stripe change. `node_modules` in the worktree is a symlink to the main folder's. The main folder holds an older
untracked copy of the plan; the branch's copy is current.

**Phase 6 changes:**
- `lib/results/timeline.ts`: games only. `buildResultsTimelinePage({ sources, before, limit? })`; `nextBefore` comes
  from the games alone. The plan said to pass an empty prize source; that would have kept the 56-day prize window and
  split sparse games across pages, so the window, empty-range jumps and `ResultsRewardSource` were removed instead.
- `lib/results/ownerResults.ts`: the list reads no prize table and returns the venue's `timeZone` (`ResultsListPage`).
  The game screen reads prizes as before (`createVenueRewardSource`, now `read` only; `boundBefore` removed).
- `lib/results/resultsDisplay.ts`: `groupResultsMonths(games, currentYear)`, `resultsDayLabel`, `resultsTimeLabel`.
- `components/owner/results/`: `ResultsSheet` (title, list), `ResultsGameCard` (row), `GameStandingsScreen` (search
  above 10 scorers; no repeated title), `resultsUi` (`ShowMore` is plain text). `ResultsRewardRow.tsx` deleted.
  `RewardDetailScreen` now opens only from a game.
- `lib/ownerHistoryDisplay.ts`: the week/year grouping helpers lost their only caller and were removed.
- Standing rules in `partner-results-page-plan.md` already say P9 and P10: **Phase 11 doesn't need to redo them**.
  Empty list copy is "No games played yet."

**Facts and traps:**
- **Alerts must carry weekly prize wins:** they are no longer listed anywhere else (P10). The `challenge_cycle_winners`
  trigger covers them.
- `rewardPlacement.ts` still places week and day prizes; nothing lists those now. It stays because it decides which
  prizes belong to a game.
- `firstGameDate` is still computed on the first page (one small read per Live Trivia schedule) and nothing on screen
  uses it. It was already unused before this phase; removing it touches all four adapters.
- `tests/venue-seen-questions-paging-contract.test.ts` reads git-tracked files: stage a deleted file before running it.

**How to test:** `npm run test`, `npm run lint`, `npx tsc --noEmit` in the worktree. Browser check as in the Phase 4
handoff (scratchpad copy of tracked files, no `.env.local`, port 3311, mocked `**/api/**`).

**Verified:** full suite, lint and typecheck clean. Playwright Chromium at 390 and 320px with mocked APIs: list and game
screen, no sideways overflow, no text under 12px, no page errors. **Not tried** on a real phone or a real account.

**Open questions:** whether to ship Phases 3–6 before Alerts (above).
