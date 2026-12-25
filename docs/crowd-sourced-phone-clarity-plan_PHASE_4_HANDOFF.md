# Crowd Sourced phone clarity: Phase 4 handoff (2026-12-25)

## For Andrew

- Four results now stay up longer, on phones and the TV: who won the Tip-Off (6 s, was 4), the third miss (5 s, was 3), the Steal's
  result (6 s, was 4) and the first "Closing Time" screen (6 s, was 4).
- A game gets about 27 seconds longer, less than the 40 expected.
- On the TV, the two Tip-Off cards and "This round: Regulars" stay up about 2 seconds longer.
- Not live. It ships with the rest. The big banners themselves come in Phase 5. Nothing needed from you here.

## For the next agent

### 1. Next phase

**Phase 5: the banner system and the Steal (S1–S3)**, Opus 5.6 / high. It needs Phase 3 (new layout), which another session was building in this
same worktree when this was written. Out of scope: scoring, the 60 s answer clocks, the TV's look, tutorial cards, the lobby.

### 2. Starting state

- Branch `feat/crowd-sourced-phone-clarity`, worktree `.claude/worktrees/cs-phone-clarity`. This phase is one commit on top of `53a8dde3` (Phase 2).
  **Not pushed, no PR; don't push until Phase 8 (P11).**
- Phase 3's uncommitted work was in the worktree (`components/crowd-sourced/**`, `lib/crowdSourced/words.ts`, `lib/themeTokens.ts`, component tests). It
  isn't in this commit. Commit by path only; no stash, reset or checkout of files.
- No migration, data, env var or native change. `feat/tv-channels` hadn't landed on `main`; it adds two lines to `CROWD_SOURCED_TV` in `rules.ts`,
  far from these, so the later merge should be clean.

### 3. Decisions

- Times are the plan's, approved with S1, S3, S8, S10. A tiebreaker question gets the ordinary 4 s intro.
- Every third miss gets 5 s, by a wrong answer or by the clock. Clearing the round on two misses stays 3 s.
- Added: the TV's Tip-Off play was re-timed. It dropped the cards at 2.4 s and nothing else on the TV says who plays, so 6 s would have
  left 3.6 s without an answer. Same look and words.

### 4. Files

- `lib/crowdSourced/rules.ts`: `ms.thirdMiss`, `ms.closingFirstIntro` (new); `tipOffReveal`, `swingResult` (6 s).
- `lib/crowdSourced/engine.ts`: `stealIsNext(board)`, used by `finishTurn` (which time) and `afterTurnResult` (what comes next), so they can't disagree;
  `startClosing` picks the first intro at index 0. No state shape change: a game in play at the deploy keeps the deadline it has.
- `lib/venueScreenCrowdSourcedRound.ts` `tipOffPlay`: cards leave at 4.3 s, the answer lands at 4.6 s, the play is 5.5 s long.
- `lib/venueScreenDebug.ts`: the two debug scenes use 6 s.
- `docs/crowd-sourced-plan.md` §5: the new times.

### 5. Facts and traps

- The phone's own plays didn't change. The Tip-Off one ends at 2.75 s, its words stay. Phase 5's banners have the full time: 5 s and 6 s.
- The TV's Steal result, when the answer was right, takes 4.3 s. It used to be hurried to fit 4 s; now it plays at full speed.
- A TV never plays a moment that was already there when the page loaded. To watch one, load the scene before it and let a mocked poll bring the result.
- The TV page needs a venue from the database. For the check below that one read was stubbed in a throwaway copy, never committed.
- Two halves of the test suite at once on this Mac gives false failures ("Test timed out in 5000ms"). Rerun the failed files alone.

### 6. Checks

In a clean copy of `53a8dde3` plus this phase only, so Phase 3's half-done work didn't count:

- `npx vitest run`: everything passed except 9 tests in 5 files, 8 of them from timeouts under load. All 5 files passed when run alone (81 tests).
- `npx tsc --noEmit` clean; eslint clean on the changed files.
- `CROWD_SOURCED_SIM_REPORT=1 npx vitest run tests/lib.crowdSourced.simulation.test.ts`: all pass. Median game 15.4 → 15.9 min (10th–90th percentile
  13.8–17.1 → 14.2–17.6); mean of the same 1,500 games before and after, +27 s. Simulated players answer quickly; real games run longer.
- New tests: result times in `tests/lib.crowdSourced.engine.test.ts`; `tests/venue-screen-crowd-sourced-round.test.ts` checks each play fits unhurried and leaves its words up.
- In Chromium, the TV: "This round: Regulars" from 1.3 s to 4.7 s of 6; "Safe! 46 points…" from 1.9 s to the end; "Closing Time" throughout.
- **Not checked:** a real TV or phone, and `npm run crowd-sourced:screens` (it draws still screens, which this doesn't change; Phase 3 runs it).

### 7. Open questions for Andrew

None from this phase. The mockup answers belong to Phases 3 and 5.

### 8. First steps

1. Read Phase 3's handoff; if there is none, Phase 3 isn't finished.
2. With both committed, run the full tests, lint, typecheck and `npm run crowd-sourced:screens` together once: they haven't been tested combined.
3. Start Phase 5 with `lib/crowdSourced/callouts.ts`. Keep each pop inside `RULES.ms.thirdMiss` and `RULES.ms.swingResult`.
