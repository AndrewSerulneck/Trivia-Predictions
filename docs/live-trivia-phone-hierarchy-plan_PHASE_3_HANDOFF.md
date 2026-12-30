# Live Trivia on the phone: Phase 3 handoff

## For Andrew

**One thing needs your yes or no.** While fixing the closest guess I found that **two players can be paid for the same question**, in today's live game. If someone's closer guess is sent in the very last
second, the player who was closest a moment earlier has already been given 10 points, and keeps them. It's rare. The fix is small (wait 2 seconds before paying) and is written up as **Phase 3.1**. I didn't
make it, because the plan says payments don't change.

What's fixed in this phase. Nothing is live yet; it all ships together in Phase 9:

- **Once a player has answered, they can leave**: switch apps, lock the phone, close the app. Coming back shows "Locked in" and their answer.
- **Leaving without answering still forfeits the question** after 5 seconds, now also when the app is closed completely. Only that question: if a later one is on when they return, they can answer it.
- **Winning on the closest guess says "Closest guess!"** with its own celebration. The winner is never told "Wrong". Everyone else is told who won: "Jess was closest: 1,450".
- **The last question of the game has its right-or-wrong animation back.**
- The joke lines are gone, and the game is called "Live Trivia" everywhere a player looks.
- Reopening the app in the middle of a game goes straight back in, without tapping Join.

The forfeit message uses the plan's words until you choose in the mockup.

## For the next agent

### 1. Next phase

- **Phase 3.1** (Opus 5.6 / high) only after Andrew's yes. Everything needed is in the plan.
- **Phase 4** (Opus 5.6 / medium): top bar, question and answer screens. It waits for his mockup choices. Out of scope there: the break (5), joining and the waiting screen (6), the final screen (7), any TV file (H1).

### 2. Starting state

- Branch `feat/live-trivia-phone-hierarchy`, worktree `.claude/worktrees/lt-phone-hierarchy`. Phase 3 is one local commit on top of Phase 2's `25c7e414`. **Nothing is pushed.**
- No migration, data change, environment variable or deploy. No extra database reads: a closest-guess refresh now makes one read fewer.

### 3. Decisions made here

- **Nobody is told who was closest in the first 2 seconds** ("Checking guesses…"), because a last-second guess may still be saving. It only delays the words; payment is as before (hence Phase 3.1).
- **Back to the venue isn't leaving.** The plan doesn't say; today it isn't, and "Stay in the app" would be untrue.
- **A reload goes straight back in** for a player who was in the game. H7 gives that to Phase 6; it was needed here, or a reopened app would show Join and not "Locked in".
- **An answer that was still sending when the app was closed is sent again** on reopening. The server keeps the first.
- The break no longer says who won the last closest-guess question: the answer screen did, and Phase 5 removes that line anyway.
- "Not the closest" and "Question forfeited" have no animation. When nobody sends a number, it's plain "Wrong".

### 4. Files

| File | What |
|---|---|
| `lib/liveTriviaPresence.ts` | The leaving rules (`afterLeaving`), the forfeit words, and what the phone remembers (`recallLiveTrivia`, `rememberLiveTrivia`, one localStorage entry, `tp:live-trivia-game`) |
| `components/live-trivia/useLeaving.ts` | Listens for leaving, returning and reopening, and asks the rules |
| `lib/liveTriviaVerdict.ts` | How a question ended (`liveTriviaVerdict`), which animation plays (`liveTriviaReaction`), the closest-guess words. `SubmissionResult` moved here |
| `lib/liveShowdownEngine.ts` | `settleClosestGuessQuestion` pays **and** returns the viewer's result from the same list. `emceeAnnouncement` is gone |
| `lib/liveShowdownClosestGuess.ts` | `describeClosestGuess`: the outcome as data, names only |
| `lib/liveTriviaShared.ts` | `LiveClosestGuess`, `LIVE_FORFEIT`, `likeTheAnswer` (1,450 beside 1,500, but 1910 beside 1912) |
| `lib/liveShowdownSubmission.ts`, its route | Returns the saved answer; refuses a forfeit for a question that is over; code `question_ended` |
| `app/trivia/live/page.tsx` | `submit`, `onForfeit`, `onReopen`, and one effect for the reaction |
| `components/animations/LiveTriviaClosestAnimation.tsx` | "Closest guess!" |
| Deleted | `lib/liveShowdownComments.ts`, `lib/liveShowdownEmcee.ts`, `components/animations/EmceeTypeInAnnouncement.tsx` |

`LiveClosestGuess` has one field the plan didn't list: `exact`, so that the others can be told "Jess got it exactly". Someone who didn't answer has a `viewerResult` with an empty `submittedAnswer`: check for that before treating
`viewerResult` as an answer.

### 5. Traps

- **A timer proves nothing on an iPhone**: it freezes with the page and fires on return, while the page still shows the old question. `questionEndsAt` is what says whether a question is over. It is set together with the state; as a ref set a
  moment earlier it sent a forfeit for the wrong question (a test catches this).
- The server saves an ordinary answer under whichever question is on when it arrives, whatever the phone says. Only forfeits are refused. An answer held up for more than 15 seconds could land on the next question. **Plausible, not verified, not new**; look at it in CR1.
- A challenge that pays more than 10 is written in two steps, so a phone can show "+10 points" for a second before the real number. The words correct themselves; the animation doesn't. Not new, not verified.
- After a reload late in the game the phone doesn't know the player took part, so the final results still say "Next round begins" (fault 1, Phase 7).
- `components/venue/venueHubShared.tsx` still reads "showdown" in old challenge names. Leave it.
- **Every state in the iPhone check is a game of its own** (`scheduleId` is the state's name). Otherwise the phone remembers one state's forfeit in the next.
- The correct and wrong stamps still last 5½ seconds, and "Closest guess!" 2.6. All three sit over the correct answer: Phase 4 step 6 (S8).

### 6. Running and testing

```
npm run live-trivia:screens
npm run live-trivia:iphone -- --box --shots <dir>
npm run live-trivia:iphone -- --only answered-leave,unanswered-leave
npm run test ; npm run lint ; npx tsc --noEmit
```

| Check | Result, 2026-12-30 |
|---|---|
| iPhone, typing (`--box`) | 6 of 6, app and Safari |
| iPhone, 20 seconds on the Home Screen | Answered: "Locked in", no "Forfeited", no "Wrong". Not answered: "Question forfeited". App and Safari, 4 of 4 |
| Screen check | 12 of 347 pass (7 before). Expected until Phases 4–7 |
| Closest guess, refreshes overtaking each other | Fails on the old code; 150 random orders pass now, the winner paid once in each |
| The page, with a made-up server | 19 tests: every row of the leaving table, reopening, every reaction (`tests/components.live-trivia-leaving.test.ts`) |
| Real reloads in Chromium, made-up server | Answered: still "Locked in". Not answered: gone 2 s nothing, gone 7 s forfeited, a reload on Wi-Fi that takes 8 s nothing |
| Crowd Sourced iPhone check, whose script is shared | 3 of 3 screens tried (`turn-answering` in the app and Safari, `turn-teammate-again`); the other 10 not rerun |
| Tests, lint, typecheck | Pass (813 test files, 1 skipped) |

**Not checked:** a real iPhone, Android, a production build (Phase 9), and the app's own forfeit words on a device: the simulator's web view isn't the app, so it shows the browser's. No test closes the real app; reopening is tested
with a made-up browser.

### 7. Waiting on Andrew

1. Phase 3.1: yes or no.
2. His mockup choices (Phase 2), which include the forfeit words (H15). They are in one place: `FORFEIT_TITLE` and `forfeitMessage` in `lib/liveTriviaPresence.ts`.

### 8. First steps

- **3.1:** write the two-refresh test in the plan, see 110 and 110, then move the hold above the payment.
- **Phase 4:** read his choices in the plan, then the Phase 2 handoff's sizes. Start with `TopBar.tsx`. Remove the `scrollIntoView` effect in the page once the layout fits.
