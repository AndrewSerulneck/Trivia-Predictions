# TV channels, Phase 8 handoff (code review of Phases 3–7), 2026-12-25

## For Andrew

- **The review found no leak and nothing urgent.** Auto is unchanged, and a game with "Show on TV" off stays off the TV.
- **Three things are worth fixing before this ships:**
  - After switching to another group's game, the TV can show an old turn or clock for up to 10 seconds.
  - Leaving the Crowd Sourced channel can flash the "Game 1 of 2" bar for a moment.
  - When one of two groups finishes, you can't switch to the other group for up to a minute.
- A few small ones go in with them, such as a code word showing on the TV when a request fails.
- **Nothing is live.**
- **Needs you:** say go for the two fix phases, 8.1 and 8.2. They add no running cost worth noting (about one extra request per
  switch).

## For the next agent (Phase 8.1, Opus 5.6 / high; then 8.2, Sonnet 5.6 / medium)

### 1. Goal and scope

"Phase 8.1" in `docs/tv-channels-plan.md`: F1 (poll pace after a switch), F6 (error text on the TV), F7 (a stale rule in another
plan). **Don't start 8.1 or 8.2 until Andrew has said go.** Out of scope: F2, F3, F4 and F8 (Phase 8.2), F5 (not built), pushing
(Phase 9).

### 2. Starting state

- Branch `feat/tv-channels`, worktree `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/tv-channels`, from
  `origin/main` `0af4aa4e`, which was still `origin/main` on 2026-12-25. Commits: `d4a46b64` (1), `86b17752` (3), `e8dc591f` (4),
  `013da11f` (5), `d2f4ea90` (6), `73ae468e` (7), then this review's: docs only (the plan and this file).
- **Nothing pushed or deployed.** Push only in Phase 9.
- No migration, data change, env var or store release in this phase. Phase 5's migration
  (`20261225171208_crowd_sourced_tv_pick.sql`) is on production, as its handoff records; this review didn't check that again.
- The untracked `docs/tv-channels-plan.md` in the main folder is an old copy. The one in this worktree is current.

### 3. Decisions made in this phase

- No finding was fixed: fixes wait for Andrew's OK (CLAUDE.md).
- F5 gets no phase. It needs game nights, which are off; it is under "Open questions" with a recommendation.
- F3 widens C11: a result on screen counts as a game to switch away from. That is the planner's reading, and it is part of what
  Andrew is asked to OK.
- F6 is fixed in the route, not where the read fails, so every failed read is covered.
- C24 and C25 had fallen out of the plan's decisions table; they are back in it, with the same wording.

### 4. Files

Changed: `docs/tv-channels-plan.md` (status, phase table, findings F1–F8, "Phase 8.1", "Phase 8.2", open questions) and this file.
For 8.1:

- `components/venue-screen/VenueScreenClient.tsx`: the poll loop's `finally`, where `realtimeConnected` is worked out.
- `components/venue-screen/useCrowdSourcedTvChannel.ts`, `useSnatchphraseTvChannel.ts`: the two `connected` refs. Only
  `VenueScreenClient.tsx` uses them.
- `lib/venueScreenCrowdSourced.ts`, `lib/venueScreenSnatchphrase.ts`: which channel a state listens on.
- `app/api/venue-screen/state/route.ts`: the `catch`.

### 5. Facts and traps

- F1's cause is order: `setState` and the poll's `finally` run in one go, and the channel hooks' effects run after both. Don't fix
  it by delaying the poll; compare channel names.
- `rpc` in `lib/crowdSourced/server/store.ts` already logs the real database error and throws `StoreUnavailable` with only the
  function's name. That name is what reached the TV.
- With no pick, a finished game also keeps the TV for its 60 s over a game already in play (TV display plan D14), so F3 doesn't
  need a pick to happen.
- Vitest here resets `vi.fn()` implementations given in `vi.mock` factories. Use plain functions there, or set them in the test.
- Claude Code's shell may start in the main folder. Run every command from the worktree.

### 6. Verified

- F1–F6 reproduced with throwaway tests, since deleted; F7 and F8 by reading. The plan describes the test each fix needs.
- On `73ae468e`: `npm run test` (10,796 passed, 13 skipped; 753 files passed, 1 skipped), `npm run lint` and `npx tsc --noEmit`
  all clean.
- **Not verified:** a real TV, and two real games over the live connection (Phase 10).

### 7. Open questions for Andrew

- Go for 8.1 and 8.2?

### 8. First steps

1. Confirm Andrew's OK, `cd` to the worktree, check `git status` is clean.
2. Read "Phase 8.1" in the plan, then the poll loop in `VenueScreenClient.tsx`.
3. Write F1's failing test first.
