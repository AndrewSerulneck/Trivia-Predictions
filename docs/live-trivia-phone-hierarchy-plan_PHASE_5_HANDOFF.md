# Live Trivia on the phone: Phase 5 handoff

## For Andrew

**The round break now looks like the mockup.**

- **At the top, always in sight:** "Round 2 starts in", a giant countdown, "Back by 8:42 PM" and the next category. Under it, the top 10 with the player's own row marked.
- **The countdown keeps going on weak Wi-Fi.** Before, it froze.
- **It opens with** "Round 1 over", then "Up next: Round 2" and the category: 5 seconds in all.
- **Then the pop-up:** "Good time to order another round or use the restroom." It stays 6 seconds, once a break, and never with under 3 minutes left.
- **The sponsor ad** waits for the pop-up, leaves the countdown visible, and closes by itself when the round starts.
- **The phone buzzes** at 1:00 and 0:10, and stays awake for the whole game. iPhones buzz only in the app, not in a browser.

Not live yet: it ships with everything else in Phase 9. Nothing needs you now. In your real game (Phase 9), please check that your iPhone doesn't lock by itself, and that it buzzes. Next is Phase 6, joining and waiting.

## For the next agent

### 1. Next phase

**Phase 6** (Opus 5.6 / high): join, waiting, nothing scheduled, straight into a game in play, arriving mid-question. Steps and tests are in the plan. Out of scope: the final screen (7), any TV file (H1), who is paid.

### 2. Starting state

- Branch `feat/live-trivia-phone-hierarchy`, worktree `.claude/worktrees/lt-phone-hierarchy`. Phase 5 is one local commit on top of `8b1d638c`. **Nothing is pushed or deployed.**
- No migration, data change, environment variable or new request.

### 3. Decisions made here (the planner's; Andrew's are H1–H34)

- **Only the screen lock keeps the phone awake**, not `lib/useKeepScreenAwake.ts`, which falls back to a playing video. That file is for TVs and is unchanged.
- The pop-up is remembered under its own key (`tp:live-trivia-pop-up`), not in `lib/liveTriviaPresence.ts`: having a record there means "is in this game", which someone who only saw a break isn't yet.
- The ad is **asked for** only once the pop-up is over, so it isn't counted before it can be seen. The banner (`tp:trivia-round-banner`) still goes with it.
- While the sponsor banner is up, the leaderboard, pop-up and ad all leave 124 px for it at the bottom.
- A player outside the top 10 gets a last row with place and name. The server doesn't send their points, and changing that wasn't in scope.
- The countdown moves only if it is 2 seconds or more outside what the server's answer allows, counting how long the answer took.
- The final results opened late show the standings with no countdown. Phase 7 does the rest.

### 4. Files

| File | What |
|---|---|
| `lib/liveTriviaBreak.ts` | New. Pure rules: `breakEndsAt`, `backBy`, `isTimeToBuzz`, `isTimeForPopUp`, the pop-up's memory, all the timings |
| `components/live-trivia/useRoundBreak.ts` | New. `useSecondsUntil` (the local countdown) and `useRoundBreak` (pop-up, ad and buzz, one at a time) |
| `components/live-trivia/RoundBreakScreen.tsx` | Rewritten. Pinned part, then a box holding the table, the pop-up and the ad |
| `components/live-trivia/BreakPopUp.tsx`, `SponsorAd.tsx` | New. The ad is full screen outside a break |
| `lib/useScreenWakeLock.ts` | New, moved out of `components/prizes/LiveCouponFrame.tsx`, which now imports it. Plus `allowScreenWakeLock()` |
| `components/animations/LiveTriviaRoundBreakAnimation.tsx`, `RoundStartCountdownOverlay.tsx` | Rewritten to the mockup |
| `app/trivia/live/page.tsx` | `breakId`, `breakEnd`, `breakSeconds`, `onAdDue`. The old ad effect and its timer refs are gone |
| Deleted | `LiveTriviaCategoryAnnouncementAnimation.tsx`, `LiveTriviaLeaderboardRow.tsx`, the type `LIVE_TRIVIA_NEXT_CATEGORY` |
| `tests/lib.live-trivia-break.test.ts`, `tests/components.live-trivia-break.test.ts` | New |
| `scripts/live-trivia-screens.cjs` | New states: `break-no-category`, `break-pop-up`, `break-pop-up-long-category` |

### 5. Facts and traps

- **For Phase 6:** `allowScreenWakeLock()` is called in the Join tap (`onJoin`). Going straight in has no tap, so an iPhone is refused the lock until the first tap or key; `useScreenWakeLock` then asks again. Don't remove the call from Join.
- **For Phase 6:** the pop-up, buzz and ad order depend on `screen === "break"`. A player going straight in during a break gets the pop-up after 1 second, without "Round 1 over".
- `activePhase` is also `"mid_game_break"` when **no game is on**. Always check `isGameActive` with it.
- Very large digits have a text box taller than their line. It lies over the words above and catches taps: those have `relative`.
- In page tests with fake timers, move time in small steps: React draws only when each `act` ends.
- Not covered: a phone with Reduce Motion sees neither "Round 1 over" nor "Up next" (`AnimationOverlay` skips all animations) and gets no buzz in the app. The pop-up fades in.

### 6. Testing

```
npm run live-trivia:screens
npm run live-trivia:iphone
npx vitest run --shard=1/4 --maxWorkers=2      # and 2, 3, 4
npm run lint ; npx tsc --noEmit
```

| Check, 2026-12-30 | Result |
|---|---|
| Yardstick, question, answer and break states | All pass at every size |
| Yardstick, everything | 312 of 411 pass, none fail while typing. The 99 left are joining, waiting, arriving late and the final screen: Phases 6 and 7 |
| iPhone simulator, iOS 27, app web view and Safari | 6 of 6 of the typing and leaving states run again |
| Screen lock on the same simulator | Refused without a tap; after one tap, given 12 seconds later with no tap |
| A break played in Chromium in real time with a made-up server, animations and banner on | In order, never two at once; buzzed at 0:10; the ad was gone at the question; no errors |
| Tests, lint, typecheck | Pass: 12,162 tests, 13 skipped. One small fix came after (an ad arriving late), with its own test; the Live Trivia, native and report tests were run again |
| TV files against `origin/main` | None changed |

**Not checked:** a real phone (does it stay awake, does it buzz, in the app), the Android app's own web view, a production build, a real game.

### 7. Waiting on Andrew

Nothing.

### 8. First steps

Read Phase 6 and "Traps" in the plan, H7, H12, H17, H19 and H21–H23, and `lib/liveTriviaPresence.ts`. Write the tests for the arrival table first; the peek rule (H12) decides who counts as playing.
