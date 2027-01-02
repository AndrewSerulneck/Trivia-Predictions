# TV games polish — Phase 3 handoff (lighter Live Trivia effects), 2027-01-01

## For Andrew

- **What changed:** Live Trivia on the TV keeps its look but moves far less. A question arrives as a whole instead of word by word,
  the blurs and the white flash are gone, and the background holds still during a game.
- **Result in the lab:** a question with nothing changing went from 19 slow frames in 5 seconds to none. The last five seconds
  went from 64 in 4 seconds to none. Not yet tried on a real Fire Stick (Phase 10).
- **What you may notice:**
  - "We're live" stays up about a second longer. It was fading out early by mistake.
  - The red edge in the last five seconds lights up and stays lit instead of pulsing. Only the number beats.
  - On a round break the names arrive with the title. They used to pop in about a second before it.
- **Live?** No. Committed on `feat/tv-game-polish`, not pushed. It ships in Phase 9.
- **Needs you:** nothing for this phase. The two Phase 2 questions (photographers' names, faulty map questions) are still open.

## For the next agent

### Next: Phase 4 — a quieter screen (Opus 5.6 / high)

Scope is the plan's "Phase 4" section: when the TV asks the server, counting down from arrival, `setIsRefreshing`, measuring in
`AutoScaleToFit` only on change, and splitting the clock out. Out of scope: other games' effects (Phase 5), QR and m:ss (Phase 6).

### State

- Worktree `.claude/worktrees/tv-game-polish`, branch `feat/tv-game-polish`, cut from `origin/main` at `b29468f9`. Commits: plan
  `39cb53a2`, Phase 1 `58d700ef`, Phase 2 `8c5870cf`, Phase 3 (the commit that adds this file). Nothing pushed or deployed.
- No migration, no data change, no new request, no new dependency. Website only: no store release.
- No `.env*` file here except `.env.example`. Keep it that way: the lab refuses to run otherwise.

### What was built

All in `components/venue-screen/` unless a path is given.

- `fx/enter.ts`: `enterFrom(offset, still)` and `move(offset)`. Every entrance is opacity plus one whole `transform` string.
  framer-motion gives a whole string to the browser's compositor; separate `x` / `y` / `scale` props are redrawn by script each frame.
- `fx/StillGlow.tsx`: a gradient in place of a text or box shadow behind something that moves or changes each second.
- `TvQuestionReveal.tsx`: one block of text; the ring is two SVG layers (all ticks, lit ticks) with the glow as wide faint strokes.
- `TvAnswerReveal.tsx`: no blur; the rail is `scaleX`. The question's start size still comes from `lib/tvType.ts`.
- `TvGoLiveTakeover.tsx`: one wipe, no flash, smaller burst.
- `VenueScreenClient.tsx`: `gameInPlay(state)` holds the stage and the header still. `covered` keeps a game's panel unmounted until
  `GO_LIVE_PANEL_MOUNT_MS` (1.6 s, `lib/venueScreenTiming.ts`). The display times that itself, so a broken takeover can't hide a game.
- `TvRoundBreak.tsx`: rows use `layout="position"` with `layoutDependency={order}`, so they're measured only when places change. The
  old "outgoing question" handoff was never passed in by any screen and was removed.
- `TvFinalStandings.tsx`: glows are gradients; the endless background pulse is gone, and the burn-in nudge now covers this screen.
- `ScreenTransition.tsx`, `fx/MomentOverlays.tsx` (`LightStreak`, `OneShotShine`, `EdgeGlow`): same rules. Shared by every game.
- `TvLiveTriviaPregame.tsx`: the countdown's glow. It was in neither Phase 3's nor Phase 5's list.
- `fx/fxQuality.ts`, `fx/fxEngine.ts`: inside the TV app the effects tier is never above `lite`.
- `scripts/tv-perf-lab.mjs`: two new scenes (last seconds, final standings), and the reveal now gets its real 15 s. Before, it
  started 3 s in, so it measured a reveal that had already settled.

### Facts and traps

- **One easing with `times` is stretched over the whole animation**, not applied per step, once the browser runs it. That is why
  "We're live" faded early. Pass one easing per step. Check this on any keyframes touched in Phase 5.
- **A panel's first screen has no entrance.** `ScreenTransition` uses `AnimatePresence initial={false}`, which also stops the
  entrances inside it. So the first question after "We're live" is simply there. This was already so.
- **`AutoScaleToFit` measures moving boxes.** An entrance that starts below its place can push past the bottom edge and shrink the
  panel until the next render. The break's list therefore slides sideways. Phase 4 rewrites the measuring: keep this in mind.
- Running several lab pages at once makes the slow-device guard switch effects off, so twinkles vanish. That isn't a bug.
- `StageTwinkles` still runs on questions and reveals. Phase 6 removes it, because the QR rule forbids it there.
- In the "before" pictures a little confetti touched the top of the final standings' QR as it faded. Check it in Phase 6 (its step 4).
- `tests/tv-light-effects-contract.test.ts` lists Phase 5's two files that still blur: `TvBlitzResults.tsx`, `TvLetterReveal.tsx`.

### The lab, before and after

`docs/tv-live-game-polish-lab-phase-3-before.json` (Phase 2's code) against `docs/tv-live-game-polish-lab-phase-3.json`: same script,
same computer, back to back, median of 3 runs. Use these, not the Phase 1 and 2 files, for the reveal.

| Scene | Worst frame ms | Slow frames | fps |
|---|---|---|---|
| go-live | 68 → 41 | 44 → 5 | 54 → 109 |
| question, nothing changing | 33 → 10 | 19 → 0 | 70 → 120 |
| answer reveal | 50 → 34 | 32 → 16 | 53 → 71 |
| round break | 42 → 34 | 13 → 4 | 80 → 107 |
| question appearing | 42 → 26 | 19 → 4 | 66 → 104 |
| picture question appearing | 34 → 26 | 17 → 2 | 64 → 110 |
| question, last seconds | 49 → 18 | 64 → 0 | 44 → 113 |
| final standings | 43 → 33 | 21 → 14 | 63 → 75 |
| Category Blitz round | 67 → 75 | 34 → 33 | 72 → 71 |
| Category Blitz results | 33 → 34 | 6 → 5 | 107 → 90 |

Category Blitz's own effects are Phase 5; only its shared parts changed here. Its results screen drew fewer frames a second in both
of today's comparisons (107 → 90) with no more slow frames. Nothing explains it yet: look at it in Phase 5.

### Run and test

```
npm run build
node --import tsx scripts/tv-perf-lab.mjs --runs 3 --out file.json --shots dir   # about 4 minutes; --runs 1 for a quick look
npx vitest run --shard=1/2     # and 2/2
npm run lint; npx tsc --noEmit
```

Rebuild before every lab run. Run nothing else during one.

### Verified

- Lint and typecheck clean; `npm run build` succeeds. Full suite: 12,571 passed, 17 skipped, and two timed out while typecheck and
  lint ran alongside (Sports Bingo odds, selfie filters; not touched here). Both pass on their own.
- In Chromium with mocked data: every Live Trivia screen compared before and after in pictures; the stage holds during a game and
  drifts again on idle, also when the page opens mid-game; rows slide to their new places; no panel is rescaled as it arrives;
  reduced motion shows everything, moves nothing and logs no errors. Game start works for Live Trivia (from idle and from the
  pre-game), Category Blitz and Snatchphrase.

### Not verified

- A real Fire Stick (Phase 10), and the TV app's `lite` tier on a device.

### First steps for Phase 4

1. Read `getVenueScreenPollIntervalMs` (`lib/venueScreenTiming.ts`) and the poll loop in `VenueScreenClient.tsx`.
2. Read the header comment of `AutoScaleToFit.tsx` before changing when it measures.
3. Write the fake-timer tests first: a late or missing poll is the costly mistake here.
