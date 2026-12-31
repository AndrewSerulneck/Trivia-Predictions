# Live Trivia on the phone: CR1.4 handoff

## For Andrew

**Live Trivia now copes with weak Wi-Fi and locked phones. Not live yet:** it ships with the new phone screens in Phase 9.

- **Typing is safe.** A late message from the server can't bring the last question back or empty the answer box.
- **The clock keeps running when the Wi-Fi drops.** It used to freeze. At 0 the box locks and says "Time's up." An answer sent in the last second still goes.
- **An answered question stays answered** if the phone reloads the page while it is locked. It could look open again, then say "Question forfeited".
- **The final screen stays** after a reload, for everyone who played. It could vanish while someone was taking their selfie.

Nothing is needed from you for this phase. No cost, no database change, no app release.

## For the next agent

### 1. Next phase

**CR1.5** (Sonnet 5.6 / medium), once Andrew says yes: ads and animations, C15–C19 and C21–C23. The plan has the steps, one failing test first for each. Then Phase 9 (Sonnet 5.6 / medium). Out of scope for CR1.5: the clock, forfeits, and who is paid.

### 2. Starting state

- Branch `feat/live-trivia-phone-hierarchy`, worktree `.claude/worktrees/lt-phone-hierarchy`. CR1.4 is one local commit on top of `fc3d3afe`. **Nothing is pushed or deployed**; it waits for Phase 9.
- `origin/main` had nothing that this branch lacks on 2026-12-31.
- No migration, data change or environment variable.

### 3. Decisions

- Andrew asked for CR1.4 on 2026-12-31, which is its OK.
- A correction of less than 2 seconds is ignored, as in the break, so the clock never goes back up on slow Wi-Fi. The box can therefore lock up to 2 seconds away from the server's own end. The server still decides: a late answer is refused with "Time's up."
- A refresh that failed doesn't count as the newest one: an older one that gets through after it is still used.
- C35 (a forfeit sent twice) was found here and fixed here. It never cost points.

### 4. Files

| File | What |
|---|---|
| `app/trivia/live/page.tsx` | `refreshRef` numbers the refreshes, and `isOld()` drops one older than the last used (C12). `phaseEnd` and `phaseSeconds` are the one clock; `isTimeUp` locks the box (C13). `heardOccasionRef` clears another game's state, apart from arriving (C14). `hasPlayed` counts a saved place (C20) |
| `components/live-trivia/QuestionScreen.tsx`, `AnswerScreen.tsx` | Take `secondsLeft` from the page, not `state.secondsRemaining` |
| `components/live-trivia/useLeaving.ts` | `notedGame`: the note that they left is always cleared on return (C35) |
| `lib/liveTriviaBreak.ts` | `breakEndsAt` is now `phaseEndsAt`. Same rule |
| `lib/liveTriviaShared.ts` | `LIVE_TRIVIA_ANSWER_SECONDS`, checked against the engine |
| `tests/components.live-trivia-clock.test.ts` | New: late refreshes, and the clock without Wi-Fi |
| `tests/components.live-trivia-arriving.test.ts`, `…-leaving.test.ts` | C14, C20 and C35 |
| `scripts/live-trivia-screens.cjs`, `scripts/live-trivia-iphone.cjs` | Accept a running clock. New state `question-time-up` |

### 5. Facts and traps

- **Never show `state.secondsRemaining` on a screen.** It stands still without Wi-Fi. Use `secondsLeft`.
- The made-up servers in the scripts and most tests stand still, at 42, 52 or 50 seconds. The phone counts on and is put back when it is 2 seconds out, so a check must allow for that.
- `phaseSeconds` is 0 in the final results on purpose: counting there would redraw the page every second for nothing.
- `setPhaseEnd` must stay beside `setState`: the time belongs to that question, and a forfeit depends on both.
- The two script checks can't run at the same time: one `next dev` per checkout.
- C15 touches `lobbyAdKeyRef`, and C19 the champion animation. `heardOccasionRef` is where the page learns that it is another game.

### 6. Testing

```
npx vitest run tests/components.live-trivia-clock.test.ts tests/components.live-trivia-arriving.test.ts tests/components.live-trivia-leaving.test.ts tests/lib.live-trivia-break.test.ts
npx vitest run --maxWorkers=3
npm run lint ; npx tsc --noEmit
npm run live-trivia:screens
npm run live-trivia:iphone        # about 5 minutes; needs Xcode
```

| Check | Result, 2026-12-31 |
|---|---|
| The new tests, before the fix | 14 failed, at least one for each of C12, C13, C14 and C20. C35's test was written after its fault showed up in one of them |
| Full suite after | 12,522 passed, 13 skipped; lint and typecheck clean |
| `live-trivia:screens` | 546 of 546 |
| `live-trivia:iphone` | 14 of 14, in the app's web view and in Safari |
| One made-up game played through in a real browser, clock running: a late refresh, Wi-Fi off and on, reloads, the final screen | 8 of 8 (a throwaway script, not kept) |

**Not checked:** a real phone on bad Wi-Fi, or a real game. Dev and live share one database, so nothing was seeded.

### 7. Waiting on Andrew

1. His OK for CR1.5.
2. CR1.10: yes or no. Without a yes, "26.9" still ties with "26.2" miles, as on the live site.
3. CR-LT1 (prize progress, `docs/rewards-system-plan.md`).

### 8. First steps

Read CR1.5 in the plan. Start with C15's failing test: make "the sponsor ad is for those who joined" in `tests/components.live-trivia-arriving.test.ts` wait 47 seconds.
