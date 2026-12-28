# Crowd Sourced typing, Phase 2 handoff (2026-12-28)

## For Andrew

- **The new typing screen is built, not live yet.** While you type you see the question, the clock, and your answer right under the
  question. Teammates' ideas show under it when there are any. The rest comes back when the keyboard closes.
- If something goes wrong ("Already said. Try another.", "Reconnecting"), that shows under the answer too.
- Checked on simulated iPhones in every round, in the app and in Safari, also after dragging the screen and on a second answer.
- **Nothing needed from you.** Phase 3 checks Android, reviews the code and puts it live. Then it's your turn to try it on your iPhone.

## For the next agent

### 1. Phase 3: goal and scope
The plan's "Phase 3": Android check, code review of the branch, then ship (one push, one PR, one production build, T3). Out of scope: the screen
with the keyboard down, scoring, clocks, the TV, the tutorial, other games, `app/globals.css`, a native release (none is needed).

### 2. Starting state
- Worktree `.claude/worktrees/cs-typing`, branch `fix/crowd-sourced-typing`, from `origin/main` `119da55e`. Three local commits: the plan
  (`90ed47e1`), Phase 1 (`50800be4`), and Phase 2 (this one). Nothing pushed or deployed. No database, env var or native change.
- `node_modules` is there. No `.env.local`, and it must not get one.

### 3. Decisions
T1–T6 stand and are all built. Made in this phase:
- "Keyboard up" is its own mode (`typing`, `typing-tight`), apart from a short screen (`short`, `short-tight`). A short screen with no keyboard, or a
  player with no box, keeps the old rows, also while the keyboard is still closing after an answer.
- "Your turn!" uses the room under the box and ideas, and is left out where its words don't fit. Sound and buzz stay.
- The clock ring beside Back is 48 px.
- Whose turn it is, and "send an idea to get back in" for a skipped player, aren't shown while typing (T1). They are before the keyboard opens.

### 4. Files
| File | What |
|---|---|
| `components/crowd-sourced/useGameFrame.ts` | `FrameMode` and `modeFor` |
| `lib/crowdSourced/seat.ts` | `hasBox(phase, me)`: this player has something to type in |
| `components/crowd-sourced/GameFrame.tsx` | `data-typing` on the rows; clock in the header; `ShortRow` (was `TypingRow`); `TryAgain`, the retry line under the box |
| `AnswerBox.tsx`, `Ideas.tsx`, `Screen.tsx` (`Notice`) | Their place while typing: `group-data-[typing]/frame:order-*` (box 1, problems 2, ideas 3, `[data-area]` 4) |
| `useSqueeze.ts` | Layout `short` (the old steps) and `typing` (`ideas`, then `question`) |
| `Callout.tsx` | `optional`: sets `data-left-out` (invisible) when the words don't fit |
| `fx/DevMoments.tsx` | States `turn-again` and `turn-teammate-again`: send one, then type the next |
| `scripts/crowd-sourced-iphone.cjs`, `scripts/ios-typing-check/UITests/T.swift` | Four more states. The word must be above the middle, with no scores or pot in the picture. A second picture after dragging |
| `scripts/crowd-sourced-screens.cjs` | Keyboard-up rules: what shows, in what order, and that the `<input>` is the same element and still has focus |
| `tests/components.crowd-sourced-layout.test.ts`, `-game.test.ts` | "the typing screen"; the same input before, during and after |
| `docs/crowd-sourced-plan.md` | Standing rules, "The phone screen" |

### 5. Facts and traps
- Never draw `<AnswerBox>` somewhere else in the tree while typing. Move rows with `order-*`.
- Don't run `npx tsc --noEmit` while a `next dev` is running in this checkout: it reads half-written `.next/dev/types` and reports an error in
  `validator.ts` that isn't real. It passed by itself.
- In `T.swift`, states ending in `-again` get the second word. The iPhone check's `judge()` maps them to the state they start from.
- `useSqueeze` doesn't use `scrollIntoView`, which would also move the page behind.
- The white strip round the keyboard's toolbar in some app pictures is the test app's, not the game's.

### 6. Run and verify
```
npm run crowd-sourced:iphone          # about 3 min; needs Xcode and two idle simulators
npm run crowd-sourced:screens         # 1,290 checks; -- --keyboard for the 188 with the keyboard up
npm run test; npm run lint; npx tsc --noEmit
```
- iPhone check, on the old layout with the new rules: 12 of 13 fail (word below the middle, scores, pot; "Name your team" passes). Now 13 of 13, dragged as well.
- Yardstick 1,290 of 1,290. Tests 11,843 passed, 13 skipped. Lint and typecheck clean.
- Looked at by eye: 15 of the 26 iPhone pictures, and 15 keyboard-up states at 393×424 and 289×330.
- **Not checked:** Android, a real iPhone, a real two-phone game, a production build, very large text on a real phone, a phone on its side with the keyboard up.

### 7. Open questions for Andrew
None.

### 8. First steps for Phase 3 (Opus 5.6 / medium)
1. Android: boot the `hightop_api36` emulator with its on-screen keyboard. Open `/crowd-sourced?moments&state=…` in Chrome against a `next dev` here
   (never :3000), through a proxy like the one in `scripts/crowd-sourced-iphone.cjs`, which signs the player in and answers `/api`.
2. Code review of `119da55e..HEAD`. Findings become remedial phases in the plan.
3. Merge `origin/main`, run everything in section 6, then push, one PR, CI once, merge. Open the live page once after the deploy and update both plans' status lines.
