# TV games: Phase 6 handoff (2027-01-01)

## For Andrew

**What changed**

- Every game screen on the TV now has one QR code: "Scan to play", "App or browser". That includes questions, answers,
  Category Blitz rounds and Crowd Sourced in play. Crowd Sourced's lobby and "Run it back?" still show their own join code.
- Breaks count down as minutes and seconds ("8:45", not "525 s"). So does Category Blitz's results break.

**What looks different besides the code**

- A question's picture is smaller (about 30% narrower), to make room.
- Category Blitz: the categories are now on the left, the letter and clock on the right.
- Crowd Sourced in play: the code sits left of the Walk-Ins panel, on a dark card. The pot and miss lights moved left.
- On a picture question the clock ring is small and no longer says "Seconds".

**Is it live?** No. It's committed on this computer only, and ships in Phase 9.

**Needs you (optional now, required in Phase 10):** a phone scan hasn't been tried. Software read the code from
screenshots of every screen. To try it: open [the full-size question screen](tv-live-game-polish-phase-6-question.webp)
full screen and point your phone at it.

### The screens

![TV screens with the QR code](tv-live-game-polish-phase-6-screens.webp)

## For the next agent

### 1. Next: Phase 7, "Nothing on" screens for empty channels (Opus 5.6 / high)

Follow Phase 7 in `docs/tv-live-game-polish-plan.md`. Decisions G6–G8. Out of scope: Phase 8 (scheduled games show at
once), pushing, and any change under `native-tv/` or `native-tv-vega/`.

### 2. Starting state

- Branch `feat/tv-game-polish`, worktree `.claude/worktrees/tv-game-polish`, cut from `origin/main` at `b29468f9`.
  Phases 1–6 are one commit each. Nothing is pushed or deployed.
- No migration, env var, data change, dependency or new request in this phase. Recurring cost: none (the code is drawn in
  the browser).
- The plan file was open in Andrew's editor on 2027-01-01. Read it from disk before editing.

### 3. Decisions made

- The plan's G2–G5 and G9 were followed as written.
- Category Blitz: categories keep left of the code (the plan allowed that or ending above it). The contract's sizes hold
  (letter ≥ 420, timer digits ≥ 180), so the letter column moved right instead of the type shrinking.
- Crowd Sourced in play: the right team panel fills the corner, so the round uses a second spot, `crowd-round`. Words
  above the code, on a dark card over the crowd (decorative figures only).
- The Steal banner's line spacing is tighter (`py-1`, line height 1.05) so two lines end above that card. Moving it up
  would have covered the lit answer groups.
- The picture is 640×480 stage px (was 920×690 on a question, 720×540 on an answer).

### 4. Code

| File | What |
|---|---|
| `lib/venueScreenQr.ts` (new) | `venueScreenCornerQr(state, nowMs)`: `"corner"`, `"crowd-round"` or `null`. The one place that decides |
| `components/venue-screen/TvAppDock.tsx` | New words; `place` prop; `TV_APP_DOCK_STAGE` (`left` 1588, `reach` 305, `right` 84, stage px) that screens lay out around |
| `components/venue-screen/VenueScreenClient.tsx` | `TvCornerQr` redraws only when the spot changes (`useTvClock`). Replaces `venueScreenShowsCornerQr` |
| `TvQuestionReveal.tsx`, `TvAnswerReveal.tsx` | Picture column (ring 200, picture, code); without a picture, a bottom strip as tall as the dock |
| `TvLetterReveal.tsx` | Categories left, letter and clock right |
| `TvRoundBreak.tsx`, `TvBlitzResults.tsx` | `formatScreenCountdown` |
| `TvCrowdSourcedNight.tsx`, `crowdSourced/TvCs{Bottom,Stage,TipOff,Halftime,Closing,ClosingReveal,End}.tsx`, `geometry.ts` | Room for the code; confetti uses `appDockClearArea()`; `POT_AT.x` 575 |
| `tests/venue-screen-corner-qr.test.ts` (new) | Every screen → exactly one QR and its spot |
| `scripts/verify-venue-screen-qr.mjs` (new) | Browser check, below |

The QR lines in the standing rules of the fire-tv, pre-game and crowd-sourced TV plans are updated, plus a note in
`docs/category-blitz-six-categories-tv-plan.md`.

### 5. Facts and traps

- The dock sits outside the screen layers (`ScreenBody` makes its own stacking context), so nothing inside a screen can
  draw over it, and it draws over anything that reaches its corner. Lay screens out around it.
- The browser check only catches text, pictures, list rows, `[data-fit-keep]`, `[data-banner]` and `[data-slot]` under
  the dock. It missed the banner's background running under the words until the screenshots were looked at. Look at them.
- A new screen with an empty corner must be added to `venueScreenCornerQr` (or draw `TvAppDock` itself, as the carousel
  does) and to both tests. Phase 7's `TvEmptyChannel` arrives on the `idle` mode, where `venueScreenCornerQr` returns
  `null`.
- A picture fixture needs a manifest entry that has a `file` (linked photos have none).
- `tsc` can report duplicates from a stale `.next/types/routes.d 2.ts`; a rebuild clears it.

### 6. Run and verify

```bash
npm run test && npm run lint && npx tsc --noEmit
npm run build && node --import tsx scripts/verify-venue-screen-qr.mjs --shots <dir>   # [--only text]; port 3107
```

Done on 2027-01-01:

- Lint and typecheck clean; build passed.
- Full suite in two shards run side by side: one failure in each
  (`lib.sportsBingo.win-rate-calibration`, `selfie-first`), in code this phase doesn't touch. Both files passed rerun alone
  (56 tests).
- QR check: 40 screens at 1920×1080 and 1280×720, one QR each, nothing under it, code decoded from each screenshot.
- `scripts/verify-venue-screen-overflow.mjs`: all 19 fixtures fit.
- The phone's break screen already reads m:ss (`components/live-trivia/RoundBreakScreen.tsx`).

Not verified: a real phone scan and a real TV (Phase 10); the frame rate lab (`scripts/tv-perf-lab.mjs`) wasn't rerun.

Known and accepted: the code moves between its two spots when a Crowd Sourced round starts or ends; very long answers
scale down.

### 7. Waiting on Andrew

Nothing blocks Phase 7. The plan's open questions stand: G4, G11, and whether to redraw about 70 older maps.

### 8. First steps

1. Read Phase 7 and the standing rules of `docs/tv-channels-plan.md` and `docs/tv-remote-control-plan.md`.
2. Start at `selectVenueScreenState` (`lib/venueScreen.ts`) and `lib/venueScreenCarousel.ts`, and list which reads
   return `null` both for a failure and for nothing found.
