# Live Trivia on the phone: Phase 3.3 handoff

## For Andrew

**If the answer is a number, the closest guess now wins, whatever the number.** "How many wives did Henry VIII have?" If anybody says 6, they get the points, as before. If nobody does, 5 and 7 tie. That's 187 questions, up from 91, and it makes your "How to play" line true.

- Anything that counts as right today still counts: "six", or 46 where the question also accepts it.
- Names with a number in them are not numbers: *1984* the novel, *60 Minutes*, *8 Mile*, *Twenty-One*.
- Someone playing alone wins every number question with any number. That was already so for years.

Not live yet: it ships with everything else in Phase 9. Nothing needs you. Next is Phase 4, the question and answer screens.

## For the next agent

### 1. Next phase

**Phase 4** (Opus 5.6 / medium): top bar, question and answer screens. Andrew's mockup choices are H21–H30 in the plan. Out of scope there: the break (5), joining and waiting (6), the final screen (7), any TV file (H1), and who is paid.

### 2. Starting state

- Branch `feat/live-trivia-phone-hierarchy`, worktree `.claude/worktrees/lt-phone-hierarchy`. Phase 3.3 is one local commit on top of `e5f38819`. **Nothing is pushed or deployed.**
- No migration, data change, environment variable or change to the question files.

### 3. Decisions

- H31 is Andrew's (2026-12-30). H32 (what counts as a number) and H33 (nobody right today becomes wrong) are the planner's.
- Exact means the same number, or an answer the ordinary grading rules accept. If anybody is exact, only they win. That includes what those rules let through today: "98" for 98.6°F, "3" for 3.14, "4" for $4.56 million.
- A unit with no number ("yards" for "12 yards") is not exact. Today that goes to the AI judge.
- The six names are listed by slug, because "60 Minutes" reads just like "10 minutes".

### 4. Files

| File | What |
|---|---|
| `lib/liveShowdownClosestGuess.ts` | `closestGuessNumber(slug, answer)`: the number, or null. The only place it's decided; `parseLargePureNumberAnswer` is gone |
| | `NUMBER_NAMES`: the six names. `isUnit`: what may follow the number |
| | `readGuess`: the number in a guess, in digits or words |
| | `computeClosestGuessWinners`: now also takes the accepted answers. It remembers up to 5,000 graded guesses, because every phone asks again each second |
| `lib/liveShowdownEngine.ts` | `settleClosestGuessQuestion` takes the whole question, so the phone's label and the payment can't disagree |
| `lib/liveShowdownSubmission.ts`, `lib/liveTriviaAnswerAudit.ts` | Ask the same function |
| `lib/liveTriviaAiJudge.ts` | `LiveJudgeItem` has a `slug`. It is never sent to OpenAI, and a test checks the text that is |
| `lib/liveTriviaCategoryGate.ts` | The number test is gone; it never changed the result |
| `lib/liveTriviaShared.ts` | `likeTheAnswer` writes 10,000 and up with commas: "5,000,000" beside "$4.56 million" |
| `tests/lib.live-trivia-number-answers.test.ts` | New: the reader, and the real question files |
| `tests/fixtures/live-trivia/grading-pairs.json` | 14 pairs removed: their six questions never reach the judge now |

### 5. The questions that changed

- **99 joined:** 70 with an answer under 100, 16 in words, 13 with a unit. The tables in the plan's Phase 3.3 describe them.
- **3 left:** `it-was-a-bright-cold-day`, `1984-classic`, `1984-truth-is-what-state-says`.
- The other three names were never closest-guess questions, and still aren't.

### 6. Facts and traps

- **A new question can fail two tests on purpose.** One flags a bare number whose question doesn't sound like it asks for one; the other flags "30 feet" or "30 Rock". Each says what to do. Admin Publish merges without waiting for checks, so this shows up as a red `main` after publishing, and the question is already live.
- New number questions no longer gain accepted answers from the nightly key check: it drops them and says so in the review.
- `it-was-a-bright-cold-day` accepts only "1984". "Nineteen Eighty-Four" is right there only if the AI judge says so. The other two accept it. Adding it is a change to the question files, which this phase ruled out.
- A guess with two numbers counts as its first: "6 or 7" is 6.
- "One, two" is two numbers; "twenty-one" and "nineteen oh five" are one. "10k" is 10.
- `answer_variants` in the database holds only plurals and abbreviations for these questions ("1969s"), so not reading it loses nothing. Checked read-only, 2026-12-30.
- 1,096 live questions in the database are marked deleted, and can't be picked for a game.

**Cost:** as planned: one more small read per phone refresh during the answer to about one more question a game. No new scheduled job. The AI judge is asked slightly less.

### 7. Testing

```
npx vitest run tests/lib.live-showdown-closest-guess.test.ts tests/lib.live-trivia-number-answers.test.ts
npm run test ; npm run lint ; npx tsc --noEmit
```

`npm run test` takes over 2 minutes when the Mac is busy. In shards it's quicker: `npx vitest run --shard=1/4 --maxWorkers=2`, and the same for 2, 3 and 4.

| Check | Result, 2026-12-30 |
|---|---|
| New payment and sending tests, on the old code | 28 of 29 fail. The other, "one hundred" for 100, already worked |
| After, with Phases 3 to 3.2's | All pass, including both sets of 150 random orders |
| Tests, lint, typecheck | Pass (814 test files, 1 skipped; 12,117 tests) |
| The real page in Chromium, made-up server, the Henry VIII question | The label, "Closest guess!" and "Not the closest" read right on an iPhone 16 size. All 46 yardstick checks fail on layout, as expected until Phase 4 |
| TV files against `origin/main` | None changed |

**Not checked:** a real game, a real phone, or the real database being paid into. Nothing was written to it.

### 8. Waiting on Andrew

Nothing.

### 9. First steps

Read H21–H30 in the plan and the sizes in the Phase 2 handoff, then start with `TopBar.tsx`. The lines "Some number questions…" on Join and in the lobby stay until Phase 6.
