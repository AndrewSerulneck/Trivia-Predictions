# Crowd Sourced TV display — Phase 4 handoff (TV screens A: lobby and round)

## For Andrew

The bar's TV now draws the **lobby** (teams filling, join code and QR, three-picture how-to) and the whole **round**: the
3-2-1 and question, Tip-Off, each turn with the player lit and a clock, hits running into their spotlight, misses crossed
off under each team, "Already said", the Swing, the reveal and the pot paying out. It was checked in a desktop browser with a
real game played through, not on a TV (that is Phase 8). Halftime, Closing Time and the winner still look like the first
version until Phase 5.

**Not live.** Committed on the local branch, not pushed; it ships with the rest of this plan in one PR. No database, cost or
phone changes.

**Needs you:**
- You didn't mark the mockups Keep/Change, so I built them as drawn and kept "a lobby waits its turn" (D13). Say if you want
  any screen changed.
- Still open from Phase 3: **may I apply the TV channel's listen-only rule?** Needed before Ship, not before Phase 5.

## For the next agent

### 1. Next phase
**Phase 5** (Sonnet 5.5 / high): halftime, Closing Time and its reveal, winner / tie / forfeit, MVP and best answer, rematch
invite (join QR, then follow the new lobby). Out of scope: sound (Phase 6), a game night's standings (D12).

### 2. Starting state
- Worktree `.claude/worktrees/cs-tv-display`, branch **`feat/crowd-sourced-tv-display`**. Phase 4 is one local commit on top
  of Phase 3's `0a275643`. Nothing pushed or deployed.
- No migration, no data written. `20261214011219_crowd_sourced_tv_channel.sql` is still **not applied** (awaiting Andrew).
- The untracked, older plan copy in the main checkout (`docs/crowd-sourced-tv-display-plan.md` on
  `feat/tv-remote-control`) is still there; nothing in it to merge.

### 3. Decisions made here
- **D13** (plan §2): mockups built as drawn.
- A lobby and a round take the whole TV (no venue header): `tvWholeScreen` in `lib/venueScreenCrowdSourcedRound.ts`, read by
  `VenueScreenClient`. Phase 5 should extend it to its own screens.
- Reduced motion or fx tier `off`: no plays at all; the settled picture (a Tip-Off reveal keeps its cards up).
- The Tip-Off shows the clock ring. Rails keep the newest 6 lines. With 5+ answers, labels stand in two rows; an answer over
  12 characters takes two lines (Tip-Off cards: over 11).
- The pot pours where the engine pays it (`swing_result`, or a `turn_result` that finds every answer), not at the reveal.

### 4. Files
- `lib/venueScreenCrowdSourcedRound.ts` (pure): `tvShot(view)` (the settled picture; null outside a round), `tvPlay(view)`
  (timed patches over it), `fitTvPlay`, `tvSecondsLeft`, `tvWholeScreen`.
- `components/venue-screen/crowdSourced/`:
  - `useTvCsPlay.ts`: claims `cs:<gameId>:<moment>` through `useFx` once, then applies the patches.
  - `TvCsRound.tsx` (header + layout), `TvCsDugout.tsx`, `TvCsStage.tsx` (crowd canvas, labels, banner), `TvCsTipOff.tsx`,
    `TvCsBottom.tsx` (pot, lamps, clock), `TvCsFlights.tsx` (guess card, points chip, pour, 3-2-1), `TvCsOdometer.tsx`.
  - `TvCsLobby.tsx`, `TvCsHowTo.tsx`.
  - `tvCrowd.ts` (pure, time-based crowd of 100), `drawTvCrowd.ts`, `geometry.ts` (fixed places in the 1920×1080 frame).
- `components/venue-screen/CrowdSourcedTvScreen.tsx`: routes lobby → `TvCsLobby`, round → `TvCsRound`, else `FinaleScreen`
  (the Phase 15 look, which Phase 5 replaces).
- `lib/venueScreenBrand.ts` `CROWD_SOURCED_TV_COLORS`; `lib/venueScreenTiming.ts` `CROWD_SOURCED_DEBUG_SCENES`;
  `lib/venueScreenDebug.ts` `?mode=crowd-sourced-<scene>` fixtures.
- Tests: `tests/venue-screen-crowd-sourced-round.test.ts` (new, 28; drives the real engine through `tvView`),
  `tests/crowd-sourced-originality-contract.test.ts` (new folder and file listed).

### 5. Traps
- `tvScreenKey` changes each round, so the round remounts and cross-fades per board; a play starts ~0.3 s after its data.
- A first page load never plays (the fx gate swallows it). To watch plays, open a fixture, then change what
  `/api/venue-screen/state` returns (below). Raise `view.version` each step or the merge drops it.
- An inline `transition` beats `motion-reduce:` classes. Put transitions in classes.
- `railSpot`, `POT_AT`, `SCORE_AT` are hand-placed numbers: move them with any layout change.
- Under reduced motion every display screen (idle, Live Trivia too) logs a React hydration mismatch from `ScreenTransition`.
  It predates this plan and is not fixed here; CR1 may look.

### 6. Verified
- `npx tsc --noEmit` clean; `npm run lint` clean; `npm run test`: 706 files passed, 1 skipped (9,938 tests).
- Browser (headless Chromium, 1920×1080, `next dev` from the worktree, no `.env.local`,
  `NEXT_PUBLIC_CROWD_SOURCED_ENABLED=true`): all ten fixtures; then 30 real engine states fed to the state read one at a time
  (`page.route` on `**/api/venue-screen/state*`, `route.fetch()`, replace `crowdSourced.view`), frames checked by eye.
  No console errors with motion on; no HTML text under 28 px.
- Frame times with CPU throttled 6×: median 8–9 ms, p95 17–33 ms, worst 108 ms. A desktop stand-in only; whether the fx
  watchdog stepped down was not read.
- **Not verified:** a real TV or Fire TV Stick, the QR from across a room, a live Realtime message.

### 7. Open questions
Plan §8 question 0 (the channel policy). Any change Andrew wants to the screens (D13).

### 8. First steps for Phase 5
Read the plan's §5 rows Halftime to Rematch, the mockup source for those screens, and `FinaleScreen` in
`CrowdSourcedTvScreen.tsx`. Follow this phase's pattern: a pure picture + plays module, one claim per moment, fixtures first.
`tv.view.mvp` and `view.best` are ready; the read already returns `lobby` beside a finished game (D8a).
