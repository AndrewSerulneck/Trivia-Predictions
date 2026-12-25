# TV channels, Phase 8.2 handoff (remote fixes), 2026-12-25

## For Andrew

- **Fixed:** leaving the Crowd Sourced channel no longer flashes the bar. When one of two groups finishes, you can switch to the
  other right away. Picking a game from the list always shows the bar. A failed refresh never puts technical error text on the TV.
- **Nothing is live.** All the code review fixes are done.
- **Next:** Phase 9 puts everything live. After it, try it on a real TV with two groups (Phase 10).

## For the next agent (Phase 9, Sonnet 5.6 / medium)

### 1. Goal and scope

"Phase 9 — Ship" in `docs/tv-channels-plan.md`: baseline numbers, check the migration, device checklist, push, one PR, CI,
merge, read-only check on production. Out of scope: F5 (not built), new features, any store release.

### 2. Starting state

- Branch `feat/tv-channels`, worktree `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/tv-channels`.
  The last commit is this phase's, on top of `b124d8ea`. Ten commits ahead of `origin/main` as fetched (`0af4aa4e`),
  **nothing pushed or deployed**.
- `main` has moved since (the main folder was on a later branch), so fetch and merge `origin/main` before pushing, then rerun
  the tests. `feat/crowd-sourced-phone-clarity` is another unpushed branch that may land first.
- Phase 5's migration is on production. No env var, no data change, no native change.
- The untracked `docs/tv-channels-plan.md` in the main folder is an old copy. Remove nothing there without looking; it can
  block a later checkout of `main` once this plan is merged.

### 3. Decisions

- Andrew's OK for 8.2 came on 2026-12-25.
- C11 now also says a result on screen counts as a game to switch away from.
- The only words a failed refresh shows are the timed-out and unable-to-refresh sentences. The server's own error text is
  no longer shown either; it goes to the console.

### 4. Files changed

- `components/venue-screen/useTvMenu.ts`: `hasTvGameChoice` replaces the three "fewer than two games" checks (list open,
  list follow, Left / Right). `pick` takes `again`, set by the list, so the bar shows for the same game.
- `components/venue-screen/VenueScreenClient.tsx`: `barMoment` only on a group game's channel; `groupGameOnScreen` and
  `getRefreshErrorMessage` are arrow functions; the latter returns only its two sentences.
- `tests/tv-which-game.test.ts`: six new tests.
- `docs/tv-channels-plan.md`.

### 5. Facts and traps

- `console.error` now prints `Error: boom` while the TV tests run; that is a test failing on purpose.
- Run the suite in three shards side by side: `npx vitest run --shard=N/3 --maxWorkers=3`.
- A shell `cd` in the agent session may reset to the main folder; use absolute paths.

### 6. Verified

- The six new tests failed before the fixes and pass now. Full suite 10,809 passed, 13 skipped; `npm run lint` and
  `npx tsc --noEmit` clean.
- In Chromium at 1920×1080 with a TV user agent, from a scratch copy with no secrets and a stand-in state API: Right goes to the
  other game while a finished one is up; the same pick from the list shows the bar; no bar on leaving the channel with the
  answer held 3 s; an HTML 504 shows the plain sentence. No page errors.
- **Not verified:** a real TV (Phase 10).

### 7. Open questions for Andrew

- None block Phase 9. The two about game nights are under "Open questions" in the plan.

### 8. First steps

1. `cd` to the worktree, check `git status` is clean, `git fetch`.
2. Record the baseline (Phase 9 step 1) before anything is pushed.
