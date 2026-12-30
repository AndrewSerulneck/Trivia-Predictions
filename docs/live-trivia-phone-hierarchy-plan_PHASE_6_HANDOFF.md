# Live Trivia on the phone: Phase 6 handoff

## For Andrew

**Joining, waiting and arriving in the middle now look and work like the mockup.**

- **Before a game:** one short screen. When it starts, the first category, and Join. After Join: "You're in", the countdown, and "Stay on this screen."
- **A game on another day** shows the day and "See you then!", with no Join button. **Nothing scheduled** says so, and to check back.
- **"How to play"** is a link that opens your three lines.
- **A game already on opens straight in.** Someone new who arrives with less than 45 seconds left on a question sees "You join in 0:32" and which question they'll start from. Anyone already in the game never waits.
- **Just looking doesn't count as playing.** Until someone taps the answer box, types or answers, leaving sends nothing.
- **Venue Home** says "Join game" when a game is on or later that day, otherwise "Details".

**Also fixed:** a phone could take up to 15 seconds to notice that the game had started. It now notices within about a second.

**One change to sponsor ads:** the ad before a game now shows only to people who tapped Join. It also used to pop up over the final results after a game; it no longer does. The small ads that appear on scrolling no longer show on these screens, because they no longer scroll.

Not live yet: it ships with everything else in Phase 9. Nothing needs you now. Next is Phase 7, the final screen and small messages.

## For the next agent

### 1. Next phase

**Phase 7** (Sonnet 5.6 / medium): the final screen, fault 1, the loading / unavailable / lost-connection messages, inline styles, the share buttons' words. Steps are in the plan. Out of scope: any TV file (H1), who is paid, the screens of Phases 4–6.

### 2. Starting state

- Branch `feat/live-trivia-phone-hierarchy`, worktree `.claude/worktrees/lt-phone-hierarchy`. Phase 6 is one local commit on top of `4238633b`. **Nothing is pushed or deployed.** One push, in Phase 9.
- No migration, data change, environment variable or new endpoint. Cost: about 10 more state requests per phone per game, at the start.

### 3. Decisions made here (the planner's; Andrew's are H1–H34)

- **One component, `BeforeGameScreen`, for all four moments before a game**, so tapping Join doesn't rebuild the screen.
- **How someone came in is decided once per game**, on the first state received while the page is visible. A page hidden in a pocket hasn't arrived yet.
- Joining is remembered in localStorage for that game's date, so a reload keeps "You're in".
- The countdown before a game uses `startTime` and the phone's clock. `/api/trivia/live/state` is cached for up to 30 s when no game is on, so its `secondsRemaining` can be old.
- `ReadyPrompt` was replaced by `RoundStartCountdownOverlay` ("Round 1" and the category), shown whether or not they joined.
- The screen lock now covers the whole active game except the final results, and not the wait before it.

### 4. Files

| File | What |
|---|---|
| `lib/liveTriviaPhoneScreen.ts` | Rewritten. `selectLiveTriviaPhoneScreen`, `arrivesLate` (`FAIR_START_SECONDS = 45`), `lateWords`, `liveTriviaDay` |
| `lib/liveTriviaPresence.ts` | `LiveTriviaMemory.hasTakenPart`: they have touched the game, so forfeits are sent |
| `app/trivia/live/page.tsx` | `arrival`, `joinedOccasion`, `isIn`, `isWaiting`, `isStarting`, `onTakePart`, `onForfeit`. `hasOnboarded`, the rules timer and the local countdown effects are gone |
| `components/live-trivia/BeforeGameScreen.tsx`, `LateScreen.tsx`, `HowToPlay.tsx`, `aboveBanner.ts` | New |
| `components/live-trivia/useLeaving.ts` | Coming back clears only what leaving wrote |
| `components/live-trivia/AnswerScreen.tsx`, `QuestionScreen.tsx`, `formatCountdown.ts`, `types.ts`, `useRoundBreak.ts` | No verdict for someone who never saw the question; reports the first touch; one countdown format |
| `components/venue/VenueGamesPanel.tsx` | "Join game" or "Details" |
| Deleted | `JoinScreen.tsx`, `LobbyScreen.tsx` (in `components/live-trivia/`), `components/trivia/ReadyPrompt.tsx` |
| `tests/components.live-trivia-arriving.test.ts` | New: before a game, every arrival, the peek rule |
| `scripts/live-trivia-screens.cjs`, `scripts/live-trivia-iphone.cjs`, `scripts/lib/liveTriviaStates.cjs` | New states, including with the sponsor banner up. The iPhone check's `-untapped` states start before the game and tap Join |

### 5. Facts and traps

- **For Phase 7:** someone who hasn't played and opens the final results still gets `RoundBreakScreen` with no countdown. The last line of `selectLiveTriviaPhoneScreen` does it, and `tests/lib.live-trivia-phone-screen.test.ts` has a row for it: change both.
- **For Phase 7:** `hasPlayed` comes from question keys this phone showed. Arriving at a new game clears them.
- In the page, the effect that remembers "in this game" sits **after** `useLeaving` on purpose. Don't move it above.
- Having a `LiveTriviaMemory` at all means "in this game, never waits". Never write one for someone who is waiting.
- The same schedule repeats its question keys every week. Anything kept by key must be cleared for a new game, or carry `occurrenceDate`.
- The server never sends `pre_game`. The type no longer has it.
- `lib/venueScreenIdleLine.ts` is the TV's: import it, don't change it.
- Quote web addresses in zsh: an unquoted `?` is taken as a file pattern, and a wait loop on it never ends.

### 6. Testing

```
npm run live-trivia:screens
npm run live-trivia:iphone                     # about 5 minutes; needs Xcode
npx vitest run --shard=1/4 --maxWorkers=2      # and 2, 3, 4
npm run lint ; npx tsc --noEmit
```

| Check, 2026-12-30 | Result |
|---|---|
| Yardstick, everything | 501 of 519 pass, none fail while typing. The 18 left are all the final screen: Phase 7 |
| iPhone simulator, iOS 27, app web view and Safari | 14 of 14 |
| Tests, lint, typecheck | Pass: 12,210 tests, 13 skipped |
| Three arrivals in Chromium in real time against a made-up server (join then start, with a reload; arriving with 12 s left, leaving and reloading; a look, then typing) | Question 1 on screen 1 s after the start; the wait held; the look sent nothing; leaving after typing forfeited once; no errors |
| Pictures at 393×793, 289×560 and 375×553 with the sponsor banner | Match the mockup; nothing covered |
| TV files against `origin/main` | None changed |

**Not checked:** a real phone, the Android app's own web view, a production build, a real game.

### 7. Waiting on Andrew

Nothing.

### 8. First steps

Read Phase 7 and "Traps" in the plan, and H27 and H29. Run `npm run live-trivia:screens -- --only final,final-no-standings,final-opened-late` for the 18 failures. Start with fault 1: change its row in the test, watch it fail, then fix it.
