# Crowd Sourced phone clarity: CR1.2 handoff (2026-12-25)

## For Andrew

Four fixes, **not live yet**:

- **Very large Android text:** if the words can't all fit, the screen now scrolls, so nothing is cut off or out of reach.
- **Taking over a turn:** when the player who is up leaves, the teammate who takes over gets "Your turn!", the sound and the buzz.
- **Report, How to play and Sound** stay on screen on the smallest phones. Only the round's name goes.
- **Split screen on Android:** the full game screen comes back after the keyboard closes.

Nothing needs you before Phase 8, which puts everything live. After it: your real game on two phones.

## For the next agent

### 1. Next phase
Phase 8 in `docs/crowd-sourced-phone-clarity-plan.md`: merge `main`, full checks, one PR, CI once, merge, new `/info` picture, move the lasting
rules into `docs/crowd-sourced-plan.md`. Out of scope: new screen changes, a native release (phone apps load the website).

### 2. Starting state
Branch `feat/crowd-sourced-phone-clarity`, worktree `.claude/worktrees/cs-phone-clarity`. All phases are local commits, the last one CR1.2's;
**nothing is pushed** (P11: one push at the end). It was 12 commits behind `origin/main` on 2026-12-25. No migration, data change, env var or
deploy in any phase. The worktree has no env file; keep it so.

### 3. Decisions
- Andrew started CR1.2 by sending its description on 2026-12-25, which is his OK.
- `textZoom` stays unpinned in the phone shell: people who need large text would lose it.
- On a 320×454 screen (iPhone SE browser with Display Zoom) 3 of 74 states scroll, all with the longest words, and so may "Reconnecting" at 289 px
  with the longest name. Keeping the buttons costs that; hiding them again was the alternative.

### 4. What changed
- `components/crowd-sourced/useSqueeze.ts`: `areaHolds` sees rows that stick out of `[data-area]`. When every step is used and it still doesn't
  fit, `scroll` is added to `data-give` and `data-scroll` to the frame. Each squeeze measures without it, then restores the scroll position. Never
  for halftime and the finish, which scroll already. The fit tolerance went from 0.5 to 1 px: rounding alone was shrinking halftime at 440×894.
- `components/crowd-sourced/GameFrame.tsx`: the classes for that; step `name` hides only the round's name, and an empty floated `<span>` in the `<h1>`
  keeps the question's first line clear of the buttons.
- `components/crowd-sourced/fx/plays.ts`: `handedOver(prev, game)`, used by `fx/useStageFx.ts` when no new moment was heard. Not in Closing Time,
  where everybody answers (the plan's rule alone would have replayed there on every message). The engine is untouched.
- `components/crowd-sourced/useGameFrame.ts`: 700 ms with no box focused and a steady height ends the keyboard layout; also listens to `focusout`.
- `FoundAnswers.tsx` and `Headline.tsx`, found in the pictures: at 1.5× the answers at round's end lay over each other (`auto-rows-max`, and less
  padding at step `status`), and an unbroken long name ran over the pot (`break-words`).
- `scripts/crowd-sourced-screens.cjs`: sizes 320×454 and 320×568; `&zoom=1.3` and `&zoom=1.5` at 360×640; checks for the three buttons, answers
  over each other, a line running over, and scrolling where it isn't allowed.

### 5. Traps
- `next dev` allows one server per checkout. To run the yardstick in parts, start one server with `NEXT_PUBLIC_CROWD_SOURCED_ENABLED=true` on a free
  port (never 3000) and pass `--url` and `--only` to each part: about 35 s instead of minutes.
- Don't run Vitest shards side by side: every shard starts a full set of workers, and tests fail by timing out.
- jsdom has no layout. Anything about fitting has to be checked with the yardstick.

### 6. Checks
New tests failed on the old code first. Full `npx vitest run`: 10,763 passed, 13 skipped, 4 failed; those 4 read a class name that is now
conditional, the test was tightened, and all 72 Crowd Sourced, Snatchphrase and survey test files then passed (1,562 tests). `npx tsc --noEmit` and
`npm run lint` clean. Yardstick: 1,290 of 1,290 checks pass. 666 more checks at nine in-between sizes: nothing scrolled or stuck out. In
Chromium with the API mocked: the keyboard layout goes 700 ms after the box is left, and a scrolled screen keeps its place when it is measured again.
Not checked: a real Android phone with large text (the zoom is imitated by multiplying font sizes and line heights), real split screen, a real iPhone.
At 1.5× the miss dots sit on the drawn crowd in the strip; they can still be seen.

### 7. Open questions
None.

### 8. First steps
Phase 8, Sonnet 5.6 / medium: `git fetch`, merge `origin/main` into the branch, then the full checks before pushing.
