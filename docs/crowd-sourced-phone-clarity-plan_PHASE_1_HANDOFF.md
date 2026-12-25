# Crowd Sourced phone clarity: Phase 1 handoff (2026-12-25)

## For Andrew

- **While you type, the full question, the clock, whose turn it is and the answer box now stay on screen**, on every phone size checked, including
  your iPhone 16 in the app. The screen can't slide any more.
- **The number of answers is gone** from every screen.
- **Not live yet.** As you asked, it waits and ships with the rest in one build.
- With the keyboard down the screen looks the same as before, minus the number. The new layout is Phase 3.
- Nothing is needed from you until the Phase 2 mockup.

## For the next agent

### 1. Next phase

**Phase 2: the mockup** (Opus 5.6 / medium). One layout (thin crowd strip with the clock on it, P9) and the moving banners, at 393×793, 393×424 and
375×553, as a private artifact with keep / change per screen. Out of scope: any change to the game's code. Phase 3 waits for Andrew's OK on it.
Phase 4 (longer banner times) needs nothing from him and could go before it.

### 2. Starting state

- Branch `feat/crowd-sourced-phone-clarity`, from `origin/main` 0af4aa4e, worktree `.claude/worktrees/cs-phone-clarity`. Phase 1 is one local
  commit. **Not pushed, no PR, not deployed. Don't push until Phase 8 (P11).**
- No migration, data change, env var or native change. `node_modules` in the worktree is a copy; there is no `.env.local` there, and there must not be.

### 3. Decisions

All in the plan's Decisions table. Andrew, 2026-12-25: S1–S12 all approved, thin strip, no spaces for hidden answers, one push for everything. Made in
Phase 1: P12, the row beside the clock uses the game's existing lines, because they fit.

### 4. What changed

- `components/crowd-sourced/useGameFrame.ts`: one private hook, two public ones. `useFrameMode()` (new, Crowd Sourced only) returns `full`, `typing` or
  `tight`. `useGameFrame()` returns what it always did (true under 430 px): **Snatchphrase, `SurveyPage` and `PlayerSurveyInvite` use it, so don't
  change it.** `typing` = a box has focus and the height is under 80 % of the tallest seen at this width, or any height under 430. It ends when the
  height comes back, not on blur: the box disappears when an answer is sent, before the keyboard closes. `tight` = under 270 px (a sideways phone with its
  keyboard up): nothing fits, so it scrolls.
- `GameFrame.tsx`: takes `mode`. In `typing` it is `overflow-clip` and exactly as tall as the visible area. One row holds the small clock,
  `TypingHeadline` (in `Headline.tsx`) and the pot. `TurnPhase` and `SecretPhase` show no `Headline` of their own then.
- `Ideas.tsx`: idea text wraps instead of being cut; with the keyboard up this row is the first to shrink.
- `lib/crowdSourced/words.ts`: `leftWords` and `Words.left` are gone (P1).
- `data-name` marks the spans that may end in "…" (people and teams). The screen check allows cut text only there.
- `fx/devGames.ts` `devStates()` and `fx/DevMoments.tsx` `&state=<name>`: 20 states, each also as `<name>-long`. Dev only.
- `scripts/crowd-sourced-screens.cjs`, `npm run crowd-sourced:screens`: the yardstick.

### 5. Facts and traps

- **Measured in the iOS 27 simulator**, in a small web view set up like the app (below the status bar, `contentInset` never), not the real app: iPhone 16 793 → 424 px with the keyboard
  up, Pro Max 894 → 506, SE 647 → 346. The old rule was "under 430", so an iPhone 16 with a slightly shorter keyboard got the full screen, which
  doesn't fit. That is the likely cause on Andrew's phone; it wasn't seen on the phone itself.
- `visualViewport.offsetTop` goes back to 0 when the keyboard closes, and also when the box is removed while it is up. The plan's guess about the half message
  ("The other team can") is wrong. Its real cause is unproven. S1 and S2 move that message to the middle anyway.
- With the keyboard up, iOS reports `offsetTop` equal to the keyboard's height, and `getBoundingClientRect` is already relative to what is visible. Don't subtract it.
- `CrowdStage.tsx` has one place per hidden answer (`slots`). They draw nothing today, but the grid shifts with their number. Phase 3's list must not show or
  hint at them (P10).
- Other Claude sessions run dev servers on this Mac. The script takes a free port. Stop only what you started.
- Three full test shards at once, with simulators open, overloaded the Mac and gave 154 false failures. Run shards with nothing else going.
- A question may be 120 characters; the clock ring is `h-14`, which is about 49 px at most widths because the root font size is under 16 px.

### 6. Checks

- `npm run crowd-sourced:screens`: keyboard up 128 of 128 fit (before: 58 of 96 failed at the plan's first sizes). Keyboard down 98 of 280 don't, for Phase 3: long
  answers cut on the crowd picture, and 8 screens too tall with the longest words. So the script exits 1 until Phase 3; use `-- --keyboard` for a pass today.
- `npx tsc --noEmit` and `npm run lint` pass. `npm run test`: in three shards; the 31 files that failed under load all passed when rerun (662 tests).
- New tests in `tests/components.crowd-sourced-game.test.ts` ("the number of answers", "the keyboard") and one line in
  `tests/venue-screen-crowd-sourced-round.test.ts`.
- **Not checked:** a real phone, Safari's own keyboard height, Android, a message under the box ("Keep it clean.") at the smallest size with ideas showing,
  and `/info`'s picture (it still shows the old screen; Phase 8 retakes it).

### 7. Open questions for Andrew

None.

### 8. First steps

1. Read the plan's "Suggestions" table and Phase 2, then `docs/crowd-sourced-mockups/` for how the TV mockups were made.
2. `npm run crowd-sourced:screens -- --shots <scratch dir>` gives a picture of every state as it is now, to draw from.
