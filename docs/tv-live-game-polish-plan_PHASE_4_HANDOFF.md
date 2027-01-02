# TV games polish — Phase 4 handoff (a quieter screen), 2027-01-01

## For Andrew

- **What changed:** during a question each TV asks the server about 7 times a minute instead of 60. It asks when the screen is due to
  change, so the answer and the next question still arrive on time.
- **The countdown no longer trusts the TV's own clock.** A stick set to the wrong time now shows the right seconds.
- **A passing second redraws only the number**, not the question or the list around it.
- **What you may notice:** if a game is cancelled in the middle of a question, the TV can take up to about 12 seconds to leave it.
  It used to take one.
- **Live?** No. Committed on `feat/tv-game-polish`, not pushed. It ships in Phase 9.
- **Needs you:** nothing for this phase. The two Phase 2 questions (photographers' names, faulty map questions) are still open.

## For the next agent

### Next: Phase 5 — lighter effects, the other games (Sonnet 5.6 / high)

Scope is the plan's "Phase 5" section: Phase 3's rule applied to Category Blitz, Snatchphrase, Crowd Sourced and the idle, Pick 'Em,
Squares and Bracket screens. Out of scope: QR and m:ss (Phase 6), empty channels (Phase 7), live schedule messages (Phase 8).

### State

- Worktree `.claude/worktrees/tv-game-polish`, branch `feat/tv-game-polish`, cut from `origin/main` at `b29468f9`. Commits: plan
  `39cb53a2`, Phase 1 `58d700ef`, Phase 2 `8c5870cf`, Phase 3 `ea80be8f`, Phase 4 (the commit that adds this file). Nothing pushed
  or deployed.
- No migration, data change, new dependency or new env var. Website only: no store release.
- No `.env*` file here except `.env.example`. Keep it that way: the lab refuses to run otherwise.

### Decisions

- **One estimate of the server's clock**, not an arrival time per answer. Idle, waiting, Squares and Bracket answers are shared from
  the cache and can be 30 s old, so "when it arrived" would be wrong for them. An answer can only move the clock forward; one that
  isn't shared also caps it, because it was made after it was asked for.
- **`secondsRemaining` carries fractions** on the TV. No new field, so TVs still running an old page keep working. Phones get whole
  seconds as before. `revealEndsAt` is still sent, only for those old pages.
- **Category Blitz's break keeps its 4 s pace**: scores are still arriving. It lands on the next round's start.
- **The engine's 2 s closest-guess hold doesn't touch the TV.** The answer is in the TV's reply at once; only phones wait for a winner.

### What was built

- `lib/tvServerClock.ts`: `createTvServerClock`, `tvMsLeft`, `tvSecondsShown`. Runs on `performance.now()`; never reads the date.
- `components/venue-screen/useTvClock.ts`: `TvClockContext`, `useTvClock(read)`, `useTvSecondsLeft(countdown)`, and `TvOnTheSecond` for
  screens still drawn from the clock as a whole (pre-game, idle, Crowd Sourced, status line). Outside a display no time passes.
- `lib/venueScreenTiming.ts`: `getVenueScreenMsToChange`, `getVenueScreenPollIntervalMs`, `getVenueScreenRetryDelayMs`,
  `isSharedVenueScreenAnswer` (also decides the API's cache header in `app/api/venue-screen/state/route.ts`).
- `lib/liveShowdownEngine.ts`: an active game also returns `phaseEndsInMs`.
- `components/venue-screen/VenueScreenClient.tsx`: no `nowMs` state; the clock hears each answer; the poll loop uses the functions above.
- Countdowns in their own components: `TvQuestionReveal`, `TvAnswerReveal` (`HoldRail`), `TvRoundBreak` (`BreakClock`), `TvLetterReveal`
  (`TimerRing`), `TvBlitzResults` (`NextRoundClock`), and the shared `TvLastSecondsEdge.tsx`.
- `components/venue-screen/AutoScaleToFit.tsx`: needs a `contentKey`; measures on mount, on a new key, when the slot or a child of the
  content changes size, and when a font arrives.
- Tests: `tests/venue-screen-quiet.test.ts` (the plan's list, through the real display with fake timers), `tests/lib.tvServerClock.test.ts`.
- `scripts/verify-venue-screen-overflow.mjs`: two fixtures waited for words that had left those screens earlier. Corrected.

### Facts and traps

- **Entrances no longer bend the measuring.** While it reads, `AutoScaleToFit` switches off every transform inside it. An element that
  needs its own transform during that read carries `data-fit-keep` (the reveal's rail). Spell that class exactly as it is:
  `data-[measuring]:[&_*]:…` builds without an error and does nothing useful. I shipped that mistake to myself and only the built CSS
  showed it.
- **A `contentKey` that misses something leaves the panel wrongly sized** until the next key. If Phase 5 or 6 adds text, a row or a
  QR inside an `AutoScaleToFit`, add it to the key.
- framer-motion keeps the real `requestAnimationFrame`, so fake timers never finish an exit. `venue-screen-quiet.test.ts` replaces
  `ScreenTransition` for that reason.
- On a `?mode=` debug screen a countdown runs for 10 s, then jumps back, because each request starts the example again. Not a bug.
- Snatchphrase has its own clock (`useTvSecondsUntil`), already safe from a wrong TV clock. Left alone.

### The lab

Result: `docs/tv-live-game-polish-lab-phase-4.json`. Phase 3 (`ea80be8f`) was rebuilt and measured the same evening, in turn with
Phase 4, on the same Mac at 60–80% idle (one Phase 4 run was busier, 40–70%). Slow frames, the median of 3 passes per run:

| Scene | Phase 3 (3 runs) | Phase 4 (2 runs) |
|---|---|---|
| Go-live | 5, 7, 9 | 8, 5 |
| Question, nothing changing | 0, 0, 0 | 0, 0 |
| Answer reveal | 16, 17, 17 | 16, 14 |
| Round break | 4, 1, 5 | 6, 1 |
| Question appearing | 4, 4, 5 | 8, 2 |
| Picture question appearing | 2, 2, 3 | 4, 1 |
| Question, last seconds | 0, 0, 0 | 2, 1 |
| Final standings | 14, 16, 15 | 20, 11 |
| Category Blitz round | 33, 39, 45 | 39, 38 |
| Category Blitz results | 5, 4, 7 | 16, 9 |

On a still question, layouts fell from 10 to 5 and style recalculations from 25 to 5. Two scenes needed explaining:

- **Question, last seconds: the same work, 0.2 s later.** Both versions have one burst of slow frames as the red edge lights up. The
  clock is looked at every 250 ms, so Phase 4's burst starts about 2.23 s in instead of 2.03 s, and its tail crosses the 2.5 s mark
  where the lab starts counting.
- **Category Blitz results: a small real cost, left for Phase 5.** The screen that is leaving still has a live countdown. When the
  results arrive its number changes once more and plays its 0.3 s "pop" during the fade: about 8 extra frames of 25–42 ms at the
  lab's 6× slowdown, none later. This is read from the timing of the slow frames and page changes; no fix was tried. The lab shows
  it at its worst, because it cuts a round off mid-count. In a real game it is the "0" that pops.

The lab is also kinder to older versions in Category Blitz: its example round starts again with every request, so a version that
asks every second never counts down there. With a fixed round end, the round scene gave 44, 41, 36 (Phase 3) and 41, 38, 37 (Phase 4).

### Run and test

```
npm run build
node --import tsx scripts/tv-perf-lab.mjs --runs 3 --out file.json --shots dir   # about 5 minutes, on mains power; run nothing else meanwhile
node node_modules/next/dist/bin/next start -p 3107                                # then, in another shell:
BASE_URL=http://localhost:3107 VENUE_ID=brunswick-grove node scripts/verify-venue-screen-overflow.mjs
npx vitest run --shard=1/2     # and 2/2, side by side
npm run lint; npx tsc --noEmit
```

### Verified

- Lint and typecheck clean; `npm run build` succeeds.
- Full test suite on mains power: 12,598 passed, 17 skipped, one file failed. That was
  `lib.sportsBingo.win-rate-calibration`, whose setup ran past its 30 s limit while both halves ran at once; alone it passes in 10 s.
  This phase doesn't touch that code.
- In Chromium with a mocked server and 11 s questions: three questions played with the TV's clock right, 30 s fast, 30 s slow (reduced
  motion) and with the request at a change failing. Each change was asked for within 160 ms of its time and was on screen about
  0.8 s after it (0.5 s with reduced motion), most of that the cross-fade. The countdown was never off by more than 0.25 s. No page errors.
- Ten screens with very long text at 1920×1080 and 2304×1296: each panel's size equals what a fresh measurement gives once it has
  settled. The overflow check passes on all 19 fixtures.

### Not verified

- A real Fire Stick (Phase 10), and real server times over bar Wi-Fi. The request count after release is Phase 11's.

### First steps for Phase 5

1. Read the plan's "Standing rules" and `tests/tv-light-effects-contract.test.ts`, whose exception list must end empty.
2. Read `fx/enter.ts` and `fx/StillGlow.tsx`, then start with `TvLetterReveal.tsx` and `TvBlitzResults.tsx`.
3. In `TvLetterReveal.tsx`, rebuild `TimerRing` the way Phase 3 rebuilt `CountdownRing` in `TvQuestionReveal.tsx`: three flat
   strokes instead of a `drop-shadow` on each of 48 ticks, and a number that beats only in the last 5 s and **never on 0**. That
   also removes the pop described under "The lab". Check it with the "category blitz results" scene.
4. Run the lab before changing anything, so before and after come from the same day. Keep the laptop on mains power and above about
   20%: macOS slows the processor on a nearly empty battery, and both the lab and the timed tests become meaningless.
