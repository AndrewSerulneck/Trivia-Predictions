# Live Trivia on the phone: CR1.3 handoff

## For Andrew

**The seven faults in who gets paid are fixed. Not live yet:** they ship with the new phone screens in Phase 9.

- **A wrong number no longer wins as if it were exact.** "4" was paid as right for 435 House seats. It happened on five questions, and "100" for the 120-yard football field is now wrong too.
- **A late answer no longer uses up the next question.** The player sees "Time's up." and can still answer the one that's on.
- **Points no longer go missing** when two payments land at once, or when the connection drops just before one.
- **Big games count everyone.** Past 1,000 answers (23 players, 3 rounds), some were left off the board. Your biggest game so far had 108.
- **"240k", "half a million" and "one twenty" are read as people mean them.**

Nobody's past points were changed.

**One question for you.** On five questions whose answer has a decimal, a near miss still counts as exactly right: "26.9" miles ties with "26.2" for a marathon. The live site does this today. Should only the exact number win, with the closest winning if nobody has it? The catch: "98" for a body temperature of 98.6 would no longer count as exactly right. That is CR1.10; without a yes, nothing changes.

## For the next agent

### 1. Next phase

**CR1.4** (Opus 5.6 / high), once Andrew says yes: the phone's clock, old refreshes, coming back to the game (C12–C14, C20), in `app/trivia/live/page.tsx`. Then CR1.5 (Sonnet 5.6 / medium) and Phase 9 (Sonnet 5.6 / medium). Out of scope for CR1.4: ads and animations (CR1.5), and who is paid.

### 2. Starting state

- Branch `feat/live-trivia-phone-hierarchy`, worktree `.claude/worktrees/lt-phone-hierarchy`. CR1.3 is one local commit on top of `6e3bcd9e`. **Nothing is pushed or deployed**; it waits for Phase 9.
- No migration, data change or environment variable.

### 3. Decisions

- Andrew asked for CR1.3 on 2026-12-31, which is its OK.
- "100" for the 120-yard field is wrong on purpose, against H33: it is the mistake the question is about.
- C33 and C34 were found here and not fixed. C33 would make answers wrong that are right today, so it is Andrew's to decide.
- A payment that fails after it has started is never tried again: it may have arrived, and prize progress is already counted. The server logs `[live-trivia] points may be missing for answer …` with the answer's id.

### 4. Files

| File | What |
|---|---|
| `lib/liveShowdownClosestGuess.ts` | `isAnotherNumber`: an accepted answer in words needs the same number (C5). `readGuess(text, correctNumber)`: "k", "half a million", "one twenty" (C10, C11), for guesses only |
| `lib/liveShowdownEngine.ts` | `loadLivePlayerTotal` then `payLiveTriviaPoints`: the only way Live Trivia pays. `settleClosestGuessQuestion` reads the total before it marks the guess as paid (C8). `loadGameAnswers`: every answer in ordered pages, for the board and for prizes (C9) |
| `lib/liveShowdownSubmission.ts` | Any other game, round or question: "This question has ended." (C6). Its own payment code is gone (C7). A right answer's total is read before it is saved |
| `tests/lib.live-showdown-closest-guess.test.ts` | The fake database now stops at 1,000 rows, refuses pages without an order, and can fail a call (`db.fails`) |
| `tests/lib.live-trivia-number-answers.test.ts` | `ALSO_EXACT`: every whole number from 0 to 560 that wins without being the answer |
| `tests/lib.live-showdown-submission.test.ts`, `tests/api.trivia-live-submit-answer.test.ts` | Late answers, on the server and as the phone hears it |

### 5. Facts and traps

- **A new question can fail the `ALSO_EXACT` test on purpose.** It means a wrong number would be paid as exact. The test says what to do.
- `hasDigit` turns number words into digits first, so it is true for "Four hundred thirty-five". `isAnotherNumber` looks at the text itself.
- The grading rules forgive one mistyped character, decimals included: that is C33.
- The prize standings were read in pages with no order, which can repeat a row and miss another. No game has had more than one page.
- `loadLivePlayerTotal` is one small extra read when two phones settle the same winner at once.
- `NUMBER_NAMES`, H31 and H32 are unchanged.

**Cost:** none. A game under 1,000 answers still takes one read.

### 6. Testing

```
npx vitest run tests/lib.live-showdown-closest-guess.test.ts tests/lib.live-trivia-number-answers.test.ts tests/lib.live-showdown-submission.test.ts tests/api.trivia-live-submit-answer.test.ts
npx vitest run --shard=1/3 --maxWorkers=2     # and 2/3, 3/3, side by side
npm run lint ; npx tsc --noEmit
```

| Check | Result, 2026-12-31 |
|---|---|
| The new tests, before the fix | 33 failed, at least one for each of C5 to C11 |
| Full suite after | 12,502 passed, 13 skipped; lint and typecheck clean. One route test was added afterwards and passes |
| Two payments at once, with the safe write taken out | Fails: 110 instead of 120. With it, 150 random orders pass |
| Production, read only: the eight biggest games' standings from the new code | The same as the saved points, 8 of 8 |
| The real page, made-up server: the three closest-guess screens | 27 of 27 checks pass |

**Not checked:** a real game or a real phone, and no payment was made in the real database. Dev and live share one database, so nothing was seeded.

### 7. Waiting on Andrew

1. His OK for CR1.4 and CR1.5.
2. CR1.10: yes or no.
3. CR-LT1 (prize progress, `docs/rewards-system-plan.md`).

### 8. First steps

Read CR1.4 in the plan. Start with C12's failing test: an old refresh arriving late must change nothing.
