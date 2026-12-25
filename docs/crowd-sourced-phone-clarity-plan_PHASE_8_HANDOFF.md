# Crowd Sourced phone clarity: Phase 8 handoff (2026-12-25)

## For Andrew

All the phone changes ship together in this pull request and are live once it is merged: the question, clock and answer box stay
on screen, big banners say what just happened, and no screen shows a number of answers. `/info` has a new picture of the game.
No database change, no app store release, no new running cost. Store screenshots show only Venue Home, so none are out of date.

**Left, yours:** one real game with no TV, on two phones, one of them your iPhone 16 in the app. Type on every turn; miss three
times; steal once and fail to steal once; reach Closing Time. Can each player say what is happening at every moment without asking?

## For the next agent

### 1. Next phase
None. The plan is complete. If Andrew's game turns something up, add it to `crowd-sourced-phone-clarity-plan.md` as a new phase.

### 2. Starting state
Branch `feat/crowd-sourced-phone-clarity` (worktree `.claude/worktrees/cs-phone-clarity`, no env file), with `origin/main` (including TV
channels, #123) merged in without conflicts, then this commit, pushed as one PR. Check the merge with `gh pr view feat/crowd-sourced-phone-clarity`.
No migration, data change or env var.

### 3. Decisions
P1–P7, the lasting rules, are now in the Standing rules of `docs/crowd-sourced-plan.md`.

### 4. Changed in this phase
- `public/info/crowd-sourced-v5.webp` replaces `-v4` (made by `scripts/capture-info-shots.cjs --only crowd-sourced`).
- `components/info/infoContent.ts`: new source, new alt text (the old one described the old stage), two markers moved. Visible words unchanged.
- `docs/crowd-sourced-plan.md` (standing rule) and the phone clarity plan's status.

### 5. Traps
The yardstick starts its own `next dev`; stop any other one in this worktree first (one per checkout).

### 6. Checks, on the merged branch
`npx vitest run`: 10,898 passed, 13 skipped, 0 failed. `npm run lint` and `npx tsc --noEmit` clean. `npm run crowd-sourced:screens`: 1,290 of
1,290 fit. `tests/info-*`: 29 passed. `/info` looked at in Chromium at 390 and 1280 px, API mocked. Not checked: real phones (Andrew's game),
Android with large text, split screen.

### 7. Open questions
None.

### 8. First steps
Ask Andrew how the two-phone game went.
