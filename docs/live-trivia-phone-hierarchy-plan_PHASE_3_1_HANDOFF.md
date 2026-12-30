# Live Trivia on the phone: Phase 3.1 handoff

## For Andrew

**One closest guess can no longer pay two players.** The game now waits 2 seconds after time runs out before paying, so a guess sent in the last second counts. Players see "Checking guesses…" for those 2 seconds.
Not live yet: it ships with everything else in Phase 9. Points already paid in past games are unchanged.

**One new thing needs your yes or no.** A closest guess can also go **unpaid**. The points are only given out while a phone or the TV has the game open during that answer. If a bar has no TV display on, and everyone answers and locks their
phone, the winner gets nothing. It's rare and can happen today, but letting players leave after answering makes it likelier. The fix is to check again in the break: **Phase 3.2** in the plan.

## For the next agent

### 1. Next phase

- **Phase 3.2** (Opus 5.6 / high), only after Andrew's yes. The steps, tests and cost limit are in the plan.
- **Phase 4** (Opus 5.6 / medium): top bar, question and answer screens. Waits for his mockup choices. Out of scope there: the break (5), joining and waiting (6), the final screen (7), any TV file (H1).

### 2. Starting state

- Branch `feat/live-trivia-phone-hierarchy`, worktree `.claude/worktrees/lt-phone-hierarchy`. Phase 3.1 is one local commit on top of Phase 3's `8023f1ca`. **Nothing is pushed or deployed.**
- No migration, data change or environment variable.

### 3. Decisions

- Andrew asked for 3.1 on 2026-12-30. The hold is 2 seconds, as planned.
- F2 was written up, not fixed: it also changes who is paid, and he hasn't seen it.

### 4. Files

| File | What |
|---|---|
| `lib/liveShowdownEngine.ts` | `settleClosestGuessQuestion` returns the pending result when `isHeld`, before it reads names, pays or changes a flag. `CLOSEST_GUESS_HOLD_MS` is the 2 seconds |
| `tests/lib.live-showdown-closest-guess.test.ts` | New: a closer guess saved just after time runs out is the only one paid. Extended: nobody is paid at 60.5 s |

### 5. Facts and traps

- After the hold there are 13 seconds left to pay in. A phone in a game refreshes every second, and so does the TV during a question and its answer. The state route is never cached during a game.
- Only question 15 is settled again in the break. Questions 1–14 have only their own answer.
- A guess that takes more than 2 seconds to save could still cause F1. Not seen; the steps between the time check and the save are a few short database calls, and a closest guess is never sent to the AI judge.
- `awardTriviaPointsForLiveShowdown` reads a player's points and then writes the new total. Two payments to one player at the same moment could lose one. **Plausible, not verified, not new**: look at it in CR1, and in 3.2, which can pay
  one player for several questions. Pay them one after another.

### 6. Testing

```
npx vitest run tests/lib.live-showdown-closest-guess.test.ts
npm run live-trivia:screens -- --only answer-closest-pending,answer-closest-won,answer-closest-lost --shots <dir>
npm run test ; npm run lint ; npx tsc --noEmit
```

| Check | Result, 2026-12-30 |
|---|---|
| The two tests, before the fix | Both fail: 110 and 110 |
| After the fix | 12 of 12, including 150 random orders of refreshes |
| Tests, lint, typecheck | Pass (813 test files, 1 skipped) |
| The real page in Chromium, made-up server | "Checking guesses…" and "Closest guess!" looked at on an iPhone 16 size. All 27 yardstick checks fail on layout, as expected until Phase 4 |

**Not checked:** a real game, a real phone, or the real database. Dev and live share one database, so nothing was seeded.

### 7. Waiting on Andrew

1. Phase 3.2: yes or no.
2. His mockup choices (Phase 2), which include the forfeit words.

### 8. First steps

- **3.2:** write the missed-question test in the plan and see it stay at 100.
- **Phase 4:** read his choices in the plan, then the sizes in the Phase 2 handoff. Start with `TopBar.tsx`.
