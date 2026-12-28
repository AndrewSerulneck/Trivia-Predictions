# Crowd Sourced typing, Phase 3 handoff (2026-12-28)

## For Andrew

- **It goes live with this merge.** While you type, you see the question, the clock and your answer right under the question, in every round.
- **Android is fine.** It never had the hidden box, and the new typing screen reads well there too, in the app and in Chrome.
- **Your turn:** play one game on your iPhone, in the app. In the Tip-Off, on a turn, when sending an idea, in a Steal and in Closing Time:
  can you read each letter as you type it?
- **One small thing needs your OK.** When you leave Crowd Sourced, the game used to shrink into its card. Now it stands still for half a second, then
  Venue Home appears. Nothing breaks. The fix is planned as CR1.1.

## For the next agent

### 1. What's next
Phase 4 is Andrew's own check; no agent work. CR1.1 (the exit animation) is fully described in the plan and **waits for his OK**. Out of scope: the
screen with the keyboard down, scoring, clocks, the TV, other games, `app/globals.css`, a native release.

### 2. State
- Branch `fix/crowd-sourced-typing`, worktree `.claude/worktrees/cs-typing`, from `origin/main` `119da55e`, which had not moved. Phase 3 changed docs only.
- Shipped as one PR and one production build (T3). Check with `gh pr list --state merged --head fix/crowd-sourced-typing`.
- No database, env var or native change, so there is nothing to undo but the merge.

### 3. Decisions
T1–T6 stand. F1 didn't hold up the release: it is cosmetic, and `CLAUDE.md` has review fixes wait for Andrew.

### 4. Files
Docs only: the plan, this note, and the status lines of `crowd-sourced-plan.md` and `crowd-sourced-phone-clarity-plan.md`. The Android check was a throwaway script.

### 5. Android: what was seen
Emulator `hightop_api36` (Android 16, 1080×2400, Gboard), the made-up games on `next dev`, pictures read with the same `judge()` as the iPhone check.
- **App** (the 2.0.3 shell from `native/`, pointed at the dev server): 11 of 11 states, also after dragging.
- **Chrome 156:** 11 of 11, also after dragging. In four extra runs with Chrome started fresh, the box was readable but Chrome's own "Install" offer lay over the clock and part of the question for a few seconds.
- **With the game back inside the wrapper** (the cause on iPhones), in the app: 4 of 4 tried states readable. Android shrinks the page, so it never had this bug.
- In an early run on an overloaded Mac, one Chrome picture showed the keyboard over the full screen, box hidden. The script was then tapping before the new page had
  loaded. It didn't come back in the 15 Chrome runs after that was fixed. If a player ever reports it, start there.

Traps, if you do this again:
- Start the emulator with `-gpu host`. Its default draws in software and used about 10 cores for two emulators.
- `-read-only` lets two run from the same device and keeps nothing.
- Gradle writes to `~/Library/Caches/hightop-native/android`, shared by every checkout. A test build replaces `app-debug.apk` there. The test one was moved out, so build again if you need it.
- Give a test build its own `applicationId`, in `google-services.json` too, and `server.cleartext: true`.
- Wait until the page has been served before looking for the box: Android shows the last screen's picture while an app starts.

### 6. Verified
```
npm run crowd-sourced:iphone     13 of 13 readable, dragged as well
npm run crowd-sourced:screens    1,290 of 1,290
npm run test                     11,843 passed, 13 skipped
npm run lint; npx tsc --noEmit   clean
```
Code review of `119da55e..27761886`: one finding, F1.
**Not checked:** a real iPhone or Android phone, a real two-phone game, very large text on a real phone, a phone on its side with the keyboard up.

### 7. Waiting on Andrew
His iPhone check (Phase 4), and his OK for CR1.1.

### 8. First steps for CR1.1, once he agrees (Sonnet 5.6 / medium)
New branch from `origin/main`. Read "Phase CR1.1" in the plan and `runVenueGameReturnTransition` in `lib/venueGameTransition.ts`. Write the failing test first.
