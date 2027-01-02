# TV games polish — Phase 5 handoff (lighter effects, the other games), 2027-01-01

## For Andrew

- **What changed:** Category Blitz, Snatchphrase, Crowd Sourced, Pick 'Em and the idle slides look the same but ask much less of a
  Fire Stick. Nothing blurs or glows while it moves any more.
- **What you may notice:** the Category Blitz letter lands from a little closer. A Crowd Sourced question arrives in one piece, not
  word by word. Crowd Sourced and Snatchphrase clock rings step once a second. The colours behind the idle slides hold still, and
  one ring goes out from the "Get the app" code instead of two.
- **Two old faults fixed:** a TV that had just been switched on showed a score ticker that never scrolled, and a "Get the app" screen that
  stood completely still. The last "e" of "Challenge" was also cut off.
- **Your two answers are done.** Question photos show the photographer's real name, and the six maps (Canada, India, Arizona,
  Luxembourg, Kenya, Nigeria) are redrawn. On five famous-landmark photos nobody could be confirmed, so they say "Photo via Unsplash".
  The Kennedy Space Center photo leaves out "SpaceX", and 23 paintings say only "Wikimedia Commons", because the name gives the
  answer away.
- **Live?** No. Committed on `feat/tv-game-polish`, not pushed. It ships in Phase 9.
- **One question, nothing waits on it:** about 70 older maps leave out a neighbouring country and show sea there (Cuba's map has no
  Florida). The highlighted place isn't affected. Redraw them too?

## For the next agent

### Next: Phase 6 — QR on every game screen, and m:ss (Sonnet 5.6 / high)

Scope is the plan's "Phase 6" section. Out of scope: empty channels (Phase 7), live schedule messages (Phase 8), shipping (Phase 9).
Phase 5 was named Sonnet 5.6 / high and ran on Opus 5.6, the model this session was using.

### State

- Worktree `.claude/worktrees/tv-game-polish`, branch `feat/tv-game-polish`, cut from `origin/main` at `b29468f9`. Phase 4 ends at
  `11ace282`; Phase 5 is the commit that adds this file. Nothing pushed or deployed.
- No migration, database change, new dependency or env var. Website only: no store release.
- No `.env*` file here except `.env.example`. Keep it that way: the lab refuses to run otherwise.

### Decisions

- **Photo credits: real names** (Andrew, 2027-01-01), from each question's own `imageCredit`, unless the name gives the answer away.
- **The six maps keep their file names**, so no question link or database row changed.
- **The stage holds still on idle slides** (`stageHolds` in `VenueScreenClient.tsx`). Most slides cover it, and hiding it took "Get the
  app" from 5 slow frames to 0 and the Crowd Sourced slide from 17 to 0.
- **Crowd Sourced's round canvas wasn't capped at 30 fps.** It already rests between moves, and the lab showed no need. The idle
  slide's mini crowd is capped in the TV app, and is drawn only while somebody runs.
- **Two files keep separate `x`/`y` props:** `TvCsLobby` (names change sides, which framer's layout measures) and `TvCsHowTo` (inside
  an SVG, where the browser has no layer to move).

### What was built

- `TvLetterReveal.tsx`: `SLAM` (from 2.4×, held at 1.9×), `RingTicks`; only the number beats in the last 5 s, never on 0.
- `TvBlitzResults.tsx`: the list arrives as one piece; rows are measured only when the order changes.
- `crowdSourced/TvCsClockRing.tsx`: `TvCsClock` and `useTvCsSeconds` read the clock. `TvCsRound`, `TvCsClosingAsk` and
  `CrowdSourcedTvScreen` no longer take `nowMs`, so a second draws only the clock and the last-seconds edge.
- `crowdSourced/*`: the beam, knot and winner's flood move by `transform`; lamps fade a lit layer in; flying cards use `StillGlow`.
- `TvPickEmBoard.tsx`: the score flash is a glow drawn once that fades (`pickem-flash-glow`).
- `fx/ShineSweep.tsx`: a timer starts each sweep, so nothing runs in between.
- `crowdSourcedInviteScene.ts`: `inviteStillForMs`.
- `scripts/build-question-media.mjs` and `lib/questionPictures.ts`: credits. `scripts/generate-region-maps.cjs` and
  `scripts/geo-regions.cjs`: countries that cross the date line are drawn, state maps show Canada and Mexico, `FRAME_OVERRIDES`.
- `scripts/tv-perf-lab.mjs`: scenes for every game and idle slide; `--only <regex>`; `--css "<rules>"` hides a part to see its cost.
- `tests/tv-light-effects-contract.test.ts`: the exception list is gone. New checks: no animated shadows, colours or sizes; whole
  transform strings; no sliding rings; loops run on the first screen.

### Facts and traps

- **A loop can be silently dead on the first screen a TV shows.** `ScreenTransition` and `TvCarousel` use
  `AnimatePresence initial={false}`, and framer passes that to everything inside: a looping animation jumps to its last frame and stays.
  `TvIdleAttract` clears it with `PresenceContext.Provider value={null}`. Check any new loop as the first scene:
  `--only "get the app"`.
- **Long lab runs can flatter old code.** When the display finds itself slow it turns its effects down or off for good. In the 27-scene
  run the old build did that during Category Blitz, so its later scenes hardly moved. Compare those with `--only`.
- `initial={false}` with a keyframe list shows the last keyframe and plays nothing. Give a real `initial`.
- Keyframes with `times` need one easing per step.
- "Get the app" is still the heaviest idle screen in the lab (14 slow frames in 5 s). Its ring is most of that. The lab draws without
  a graphics chip, so a real stick should do better; Phase 10 tells.
- Not touched, not in this phase's list: `fx/FlipChar.tsx`, `TvLiveTriviaPregame.tsx` and `fx/BrandStage.tsx` (pre-game, waiting,
  Squares, Bracket) still use separate `x`/`y`/`scale` props.

### The lab

Same Mac, mains power, same evening. Median of 3 passes, slow frames before → after. `next start` served both builds.

| Scene | Before | After |
|---|---|---|
| Category Blitz round | 42 (worst 118 ms) | 27 (worst 51 ms) |
| Category Blitz results | 11 | 8 |
| Category Blitz, last seconds | 4 | 4 |
| Get the app | 31 | 14 |
| Other idle slides | 0 | 0 |
| Live Trivia, all eight scenes | 0–16 | 0–17 (code unchanged; "question appearing" 4 → 8, Phase 4 measured 2 and 8) |

Crowd Sourced and Snatchphrase, run by themselves (2 passes) so that both builds keep their effects on:

| Scene | Before | After |
|---|---|---|
| Crowd Sourced turn, last seconds | 11 | 0 |
| Crowd Sourced halftime | 6 | 3 |
| Crowd Sourced round intro | 5 | 4 |
| Answer found / pot paid / winner | 2 / 3 / 2 | 2 / 3 / 1 |
| Lobby, turn, closing time, closing reveal | 0 | 0 |
| Snatchphrase puzzle / solved | 4 / 1 | 3 / 2 |
| Idle Crowd Sourced slide | 15 | 0 |

On a Crowd Sourced turn where nothing changes, style recalculations fell from 551 to 6 in 5 s.
Files: `docs/tv-live-game-polish-lab-phase-5-before.json`, `-phase-5.json`, and `-phase-5-before-crowd.json` (the by-themselves run, old
build; its "after" is only in the table).

### Run and test

```
npm run build
node --import tsx scripts/tv-perf-lab.mjs --runs 3 --out file.json --shots dir     # about 7 minutes; run nothing else meanwhile
node --import tsx scripts/tv-perf-lab.mjs --runs 1 --only "blitz"                  # a quick look
node node_modules/next/dist/bin/next start -p 3107                                  # then, in another shell:
BASE_URL=http://localhost:3107 VENUE_ID=brunswick-grove node scripts/verify-venue-screen-overflow.mjs
npx vitest run --shard=1/2     # and 2/2, side by side
npm run lint; npx tsc --noEmit
```

### Verified

- Lint, typecheck and build are clean. The overflow check passes on all 19 fixtures.
- Full test suite: 12,609 passed, 13 skipped, 1 failed: `tests/selfie-first.test.ts`, a timed camera test this phase doesn't touch.
  Alone it passes. The same kind of timing failure hit three other files when more ran at once; they also pass alone.
- Before and after screenshots of 19 scenes compared by eye: same layout and look.
- Crowd Sourced's found answer, steal, halftime and winner, Pick 'Em's score flash, the ticker and the "Get the app" loops watched
  frame by frame in Chromium: each plays, and ends where it should.
- Reduced motion: five screens, nothing running, no page errors.

### Not verified

- A real Fire Stick (Phase 10).
- The shake of a Crowd Sourced guess nobody said, and the stream of lights when the pot pays out, weren't seen in a still.
- Squares and Bracket were changed by the same pattern but not looked at: both are switched off.

### First steps for Phase 6

1. Read the plan's "Phase 6" and "Standing rules", then `TvAppDock.tsx` and `venueScreenShowsCornerQr`.
2. Anything you put inside an `AutoScaleToFit` goes in its `contentKey`.
3. The Crowd Sourced last-seconds edge (`LowEdge` in `TvCsRound.tsx`) and the shared `EdgeGlow` reach the corners: keep the QR above
   them in the stacking order, so the code is never tinted.
4. `NextRoundClock` in `TvBlitzResults.tsx` and `BreakClock` in `TvRoundBreak.tsx` are the two countdowns that need m:ss.
