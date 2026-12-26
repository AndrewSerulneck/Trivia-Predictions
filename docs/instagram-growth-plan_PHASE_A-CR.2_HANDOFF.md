# Instagram growth plan — Phase A-CR.2 handoff (the share sheet stays open)

**For Andrew:** A player sharing a win in Category Blitz or Live Trivia no longer loses the share screen, or the selfie in it, when the finish
screen changes by itself. In Category Blitz it stays until they close it, even if the next game starts. Live Trivia's finish screen shows its icon
again. **Not live yet.** Needs you: a yes to A-CR.3.

## For the next agent

### 1. Next phase
**A-CR.3, only after Andrew says yes** (he asked for A-CR.2 only): one bad event can't block the usage counts (F3). Files:
`app/api/analytics/events/route.ts`, `lib/analytics.ts`, `tests/analytics-events-delivery.test.ts`. Scope, fix and tests:
`docs/instagram-growth-plan.md` §7. Then **A-Ship**.
Out of scope: the parked alcohol phases (L1, L2, M3), any migration, any new request or timer.
**B1 needs no answer** and can start in its own worktree on `feat/partner-posts-v2`.

### 2. Starting state
Branch `feat/victory-selfie`, worktree `.claude/worktrees/victory-selfie`. This phase is the commit after `1b243e1c`. **Not pushed, not deployed.**
No data was read or changed, no migration, no new request to our server.

### 3. Decisions
- Category Blitz: the sheet stays even when the next game starts, as the plan says. That round's clock runs meanwhile, so a player who keeps
  sharing loses answering time.
- Beyond the plan's wording: a dropped connection no longer takes the sheet away either. In the lobby one failed poll shows "Connection error"
  instead of the game, which would have closed it.
- Live Trivia: a new game starting still closes the sheet, as planned.

### 4. Files changed
- `components/category-blitz/CategoryBlitzGame.tsx`: `sharing` holds the props `CompleteScreen` had when the sheet opened; `finished` is the held or
  the live props; `stagePhase` is null while held, so no other screen shows; `dieKey` is null while held, so there is no letter die and no watchdog
  for it. `CompleteScreen` has a new `onSharing` prop, passed to `StoryShareLauncher`'s `onOpenChange`.
- `app/trivia/live/page.tsx`: `key="share"` on both launchers (F7); `/brand/live-trivia-icon.png` (F8).
- `docs/CATEGORY_BLITZ_CONTINUOUS_DEFAULT_PLAN.md`: one new standing rule.
- Tests: new `tests/components.category-blitz-share-hold.test.ts` (5); two more in `tests/share-win-button.test.ts`.

### 5. Traps
- `tests/category-blitz-letter-die-contract.test.ts` pins the line that renders `LetterDieRoll`. Change `dieKey`, not that line.
- Without the null `dieKey`, the die's watchdog would play the Majority Rules takeover over the open sheet.
- `lib/categoryBlitz.ts` looks binary to plain `grep`; use `grep -a`. This Mac has no `timeout` command.

### 6. Checks
- Six of the seven new tests failed before the fixes. The seventh (closing during the finish screen) passed before too; it guards existing behaviour.
- Full suite: 10,995 passed, 13 skipped. `npx eslint .` and `npx tsc --noEmit` clean. `node tests/browser/victory-selfie.mjs` passes.
- A throwaway Chrome run (not kept): the real game and share sheet, a fake camera and mocked routes at 390 × 844. With a selfie taken, the sheet
  stayed, with its selfie, through the lobby, a failed poll and the next game's first 7 s. Closing it showed the next game's board.
- **Not checked:** Live Trivia's layout change in a browser (the review showed it on a model; the test only checks the keys), and a real phone.
  Both are for A-Ship.

### 7. Open questions for Andrew
1. OK to do A-CR.3?

### 8. First steps
1. With his yes: A-CR.3 (Sonnet 5.6 / medium). Write its three tests, see them fail, then fix.
2. Without it: B1 (Opus 5.6 / high).
