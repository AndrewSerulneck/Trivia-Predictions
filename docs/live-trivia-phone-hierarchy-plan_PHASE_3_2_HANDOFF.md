# Live Trivia on the phone: Phase 3.2 handoff

## For Andrew

**A closest guess is now paid even if every phone was locked and no TV was on.** The game checks each round again when the break starts, pays anyone it missed, and the break's leaderboard includes those points.
It also fixes a second way to lose points: when one player was paid twice at the same moment, one payment could disappear.

Not live yet: it ships with everything else in Phase 9. Points missed in past games are not paid back. If nobody opens the game for the whole break (almost 9 minutes), that round's missed points are still lost.

Your mockup answers arrived later on 2026-12-30. Next is Phase 3.3 (the closest guess wins on every number question), then Phase 4.

## For the next agent

### 1. Next phase

**Phase 3.3** (Opus 5.6 / high): every number answer goes to the closest guess. It builds straight on this phase's code: read its section in the plan, and keep every test here passing. Then **Phase 4** (Opus 5.6 / medium): top bar, question and answer screens. Andrew's mockup choices are in: H21–H30 in the plan. Out of scope there: the break (5), joining and waiting (6), the final screen (7), any TV file (H1).

### 2. Starting state

- Branch `feat/live-trivia-phone-hierarchy`, worktree `.claude/worktrees/lt-phone-hierarchy`. Phase 3.2 is one local commit on top of Phase 3.1's `789d56e6`. **Nothing is pushed or deployed.**
- No migration, data change or environment variable.

### 3. Decisions

- Andrew asked for 3.2 on 2026-12-30.
- A question where somebody who isn't the closest already has points is skipped: it was settled before a closer guess was saved, and paying again would pay two players (F1).
- The lost payment (F3) was fixed in this phase because paying in the break makes it likelier.
- If the check fails, the break still shows and the next refresh tries again.

### 4. Files

| File | What |
|---|---|
| `lib/liveShowdownEngine.ts` | `settleMissedClosestGuessesOnce`: one check per round on each server; refreshes that overlap wait for it. Called in `getLiveShowdownState` just before `loadGameLeaderboard` |
| | `settleMissedClosestGuesses`: finds the questions still owed and passes each to the existing `settleClosestGuessQuestion`, one after another |
| | `loadRoundClosestGuessQuestions`: questions 1 to 14 of the round. Like `loadSessionQuestion`, it falls back to rows with no occurrence date, and to a question's id |
| | `awardTriviaPointsForLiveShowdown`: writes the new total only if the old one hasn't changed, up to 8 tries |
| `tests/lib.live-showdown-closest-guess.test.ts` | 9 new tests. `game()` now takes a list of answers for questions 1, 2, 3…, and gives every game a new schedule id, because the engine remembers which rounds it has checked |

### 5. Facts and traps

- Question 15 isn't in the new check: the break already settles it on every refresh.
- The check remembers rounds in memory, per server. A new server checks again, and finds nothing owed.
- If a server stops between marking a guess as paid and adding the points, those points are lost. Not new, not seen.
- Three unverified things are listed for CR1 under Phase 8 in the plan: a right answer's points, prize progress, and the break's top 10 in a game of 23 or more players.

**Cost:** 3 or 4 small database reads per round on each server, then about 3 to 6 reads and writes per missed winner. Nothing is added to the refresh each second. No new scheduled job.

### 6. Testing

```
npx vitest run tests/lib.live-showdown-closest-guess.test.ts
npm run test ; npm run lint ; npx tsc --noEmit
```

| Check | Result, 2026-12-30 |
|---|---|
| The new tests, before the fix | 7 of 9 fail. The other 2 guard against paying twice, which the old code didn't do in the break |
| Two servers at once, with the check but without the safe write | Fails: 110 instead of 120 |
| After the fix | 21 of 21, including 150 random orders of two servers refreshing together |
| Tests, lint, typecheck | Pass (813 test files, 1 skipped; 11,984 tests) |

**Not checked:** a real game, a real phone, or the real database. Dev and live share one database, so nothing was seeded.

### 7. Waiting on Andrew

Nothing. Q1 is answered: Phase 3.3.

### 8. First steps

Phase 3.3: its failing tests, in `tests/lib.live-showdown-closest-guess.test.ts`. Phase 4 later: his choices in the plan, the sizes in the Phase 2 handoff, then `TopBar.tsx`.
