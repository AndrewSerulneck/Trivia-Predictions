# Crowd Sourced TV display — Phase 2 handoff (guess log and MVP)

## For Andrew

The game now keeps a list of every guess in the round being played: each Tip-Off answer, each hit, each miss, an answer
someone had already said, a player running out of time, and the Swing. It also keeps count of how much of the crowd each
player found, so at the end it can name the game's MVP (ties share it). Only the bar's TV gets either: phones get exactly
what they got before. Rude answers and answers the AI couldn't check still show as a dash. Nothing is live: committed on
the local branch, not pushed (it ships with the rest of this plan in one PR). No database change. Nothing needs you.

## For the next agent

### 1. Next phase
**Phase 3** (Opus 5.5 / high): lobbies on the TV (migration replacing `crowd_sourced_tv`), the venue TV channel (D3), poll
pace. Phase 7 runs beside it in another session. Phase 4 waits on Andrew's answers to the Phase 1 mockups. Out of scope
here and still to do: any screen that draws the log or the MVP (Phases 4–5), the channel (3).

### 2. Starting state
- Worktree `.claude/worktrees/cs-tv-display`, branch **`feat/crowd-sourced-tv-display`**. This phase is one local commit on
  top of `b5b2bd77` (Phase 1); nothing pushed. The Phase 7 session may be committing to the same branch: commit only your
  own files (`git add <paths>`), never `git add -A`.
- No data changed, no migration (game state is JSON; the new fields are optional).
- The untracked plan copy in the main checkout (`docs/crowd-sourced-tv-display-plan.md`, branch `feat/tv-remote-control`)
  is **older** than this branch's (no Phase 0–2 status, old D89–D94 row). Nothing in it to merge. Left in place: it isn't
  mine to delete while other sessions run; delete it once Phases 1 and 7 are finished with it.

### 3. Decisions made here
- **Repeat** (`outcome: "repeat"`): an answer already on the stage that cost a retry, not a light (the mockups' "wobbles and
  fades"). The third one in a turn is a `miss` with its words and no answer id (the engine already counts it as a miss).
- **Not logged:** a retry because the AI judge was down (not a guess; the player gets the clock back). Teammates'
  suggestions never (D5).
- **Tip-Off:** both openers' answers in the order they arrived, then a `timeout` for an opener who didn't answer.
- **MVP needs a tally**, because `state.board` is replaced every round and `state.closing` every question. Each `Seat`
  carries `found?` (crowd points, before multipliers: answers it put on the stage, plus its team's best Closing Time answer
  when it gave it). If both openers name the same answer in a Tip-Off, only the one who put it on the stage gets it.
  `mvpOf` derives the MVP on every read; nothing stores an MVP (D7). It is given on a forfeit too; Phase 5 decides whether
  to show it there. Games already in flight have no `found` and so undercount until they end; harmless.
- **`getCrowdSourcedTv` returns `tvView` now** (plan put the swap in Phase 3). One line; it lets the existing TV tests
  cover the new fields. The TV payload grows by at most ~20 small entries; the TV screen ignores them until Phase 4.
- `ViewGuess.points` is the answer's crowd share for a hit (0 otherwise), so a rail chip can show "+25" without a lookup.

### 4. Files
- `lib/crowdSourced/types.ts`: `GuessKind`, `GuessOutcome`, `GuessEntry`, `BoardPlay.log?`, `Seat.found?`.
- `lib/crowdSourced/engine.ts`: `creditFound` (called from `reveal` and `finishClosing`), `logGuess` (replaces the array,
  never pushes, so a draft never edits its input state); calls in `finishTipOff`, `finishTurn`, the duplicate branch of
  `settle`; `startBoard` sets `log: []`.
- `lib/crowdSourced/view.ts`: `ViewGuess`, `ViewMvp`, `TvView`, `onStage`, `logView`, `mvpOf`, `tvView`. `publicView`
  untouched.
- `lib/crowdSourced/tv.ts` (`CrowdSourcedTvGame.view: TvView`), `lib/crowdSourced/server/tv.ts` (calls `tvView`),
  `lib/venueScreenDebug.ts` (`?mode=crowd-sourced` fixture now has a four-guess log; active player `r1` to match it).
- Tests: `tests/lib.crowdSourced.engine.test.ts` (new block "the round's guesses and the MVP, for the TV only", 10 tests);
  `tests/helpers/crowdSourcedSim.ts` (leak scan of `tvView` after every event with its own list of words the TV may show,
  and an independent MVP check at the end of every simulated game); `tests/crowd-sourced-server-contract.test.ts`
  (`publicView(` only in `service.ts`; `tvView(` only in `server/tv.ts`; `server/tv.ts` never names `publicView`);
  `tests/crowd-sourced-tv.test.ts` (TV read carries `log` and `mvp`).

### 5. Traps
- The simulation's chaos sends the same text ("TYPED odd") many times with different verdicts: key anything by round and
  text, or a later crashed copy hides an earlier readable one (it did, the first time).
- The `label` guard in `logView` (only answers on the stage) can't be reached by any real path today: hits and repeats are
  always on the stage. A mutation of it is caught only by the hand-built unit test ("never names an answer that isn't on
  the stage"), not by the simulation. Keep that test.
- In the existing contract helper, a definition (`tvView = (`) doesn't match `/\btvView\(/`; only calls do.

### 6. Verified
- `npx tsc --noEmit` clean; `npm run lint` clean; `npm run test`: 701 files passed, 1 failed:
  `tests/api.crowd-sourced-nights.test.ts` ("open ten minutes before…"), a timing flake under the full parallel run; alone
  it passes 41/41, and nothing in this phase touches nights. `npm run test:crowd-sourced-sql` passes.
- Mutation check: making the log show raw text fails the simulation ("the TV saw TYPED 80 in tip_off").
- Order: the engine code was written just before its tests, in the same sitting, not strictly test-first.
- Not verified in a browser: no screen draws the log yet (Phase 4).

### 7. Open questions
None new. Plan §8 stands.

### 8. First steps for Phase 3
Read the plan's Phase 3 details and §6, `lib/crowdSourced/server/tv.ts`, the applied
`supabase/migrations/20261205130000_crowd_sourced_tv.sql`, and Snatchphrase's channel (`useSnatchphraseTvChannel.ts`,
`lib/snatchphraseTransport.ts`). Write the PGlite tests first. The channel payload must be the same `tvView` object
`getCrowdSourcedTv` returns.
