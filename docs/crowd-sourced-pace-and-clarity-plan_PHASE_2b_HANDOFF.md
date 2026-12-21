# Crowd Sourced pace & clarity — Phase 2b handoff (nights play to the end)

## For Andrew

Game nights no longer stop at 90 minutes. A night now plays until every team has played its games. It also ends if a team
that still owes a game disappears between rounds (as before), or if nobody in the night has been heard from for 15 minutes
between rounds (everyone went home). A team on its own waits an hour for a second team, as you said; after that the night
is called off and isn't offered again that evening. The 75-second forfeit stays, as you said.

- Your calendar now blocks **3 hours** for a Crowd Sourced night, and the schedule screen says "up to 3 hours". No other
  game can be booked at the bar inside those 3 hours.
- If a night is still being played when a later game (for example Live Trivia) begins, the TV keeps showing the night
  until it ends, then switches. One small limit: a TV that is switched on, or reloaded, during that overlap shows Live
  Trivia, because it only keeps a night it was already showing. That is what keeps the cost at zero; see "Cost".
- **Not live.** Nothing is pushed, and game nights are switched off in production anyway. No database change was needed:
  production has no night schedules and no nights (checked 2026-12-20).
- **Nothing needs you now.** One number is the plan's, not yours: 15 minutes of silence ends a night. Say if you want it
  longer or shorter.

## For the next agent

### 1. Next phase and scope
Phase 4: build the big clock Andrew picked (Phone A, TV A; D136, D137), per the plan's Phase 4 steps. Sonnet 5.5 / medium.
Phase 5a (wording table) can also run now. Out of scope for Phase 4: wording (5a/5b), anything about nights.

### 2. Starting state
- Branch `feat/crowd-sourced-pace-clarity`. Phase 2b is one local commit on top of `e2e0d9eb` (see `git log`); not pushed,
  no PR. The branch's earlier commits (Phases 1, 2, 3 and plan edits) are also unpushed.
- Phase 6 lives on side branch `feat/crowd-sourced-pace-clarity-p6` (commit `457249d6`, worktree
  `.claude/worktrees/cs-pace-p6`); cherry-pick it onto this branch before CR1.
- `data/crowd-sourced/boards.json` is untracked on this machine and was left alone (don't commit or delete it).
- No migration, no data change, no env var, no deploy, no native change.

### 3. Decisions (all recorded in both plans' decision tables)
- D138: no time limit once a night starts. D139: calendar block 180 min (`windowMinutes`). D140: a night in play keeps the
  TV above Live Trivia. D141 (Andrew, 2026-12-20, "60 minutes is fine"): a lone team waits 60 min. D142 (Andrew,
  2026-12-20, "keep the 75 second forfeit"): `forfeitAfterMs` stays 75 s.
- `quietEndMs` = 15 min was the plan's proposal; Andrew wasn't asked separately (noted for him above).
- Differences from the plan text, and why:
  1. The "everyone's gone" ending applies **between rounds only**, not while waiting. Before the start, phones that sat down
     early and were pocketed for 15 minutes would otherwise end the night before it began. Waiting is bounded by D141.
  2. The 60-minute rule doesn't fire while two teams are there and the first round is settling (`settleMs`) or held
     (`holdMs`); it checks `!ready`.
  3. Added (not in the plan): after the hour, an evening with no night under way isn't offered (`nightFor` in
     `lib/crowdSourced/server/nights.ts`). Without it a newcomer could sit in a night that ends at once, and two teams
     arriving at 70 minutes could never start (each would reopen and end it alone). A night under way still takes
     latecomers until its block ends, as before.
  4. TV: instead of reading Crowd Sourced on every Live Trivia poll (1 s; every bar with nights on would pay), the TV's
     poll says `keep=night` when it is already showing a night in play, and only then is it read under Live Trivia.

### 4. Files changed
- `lib/crowdSourced/rules.ts`: `windowMinutes` 180 (calendar block), new `firstRoundWithinMinutes: 60`, `quietEndMs` 15 min.
- `lib/crowdSourced/nights/night.ts`: `betweenRounds` drops the `endsAt` cut-off; waiting ends as `no_show` after
  `firstRoundWithinMinutes` if no round is ready; a break ends on `everyoneGone` (no member `seenWithin` `quietEndMs`);
  `holdFor` no longer reads `endsAt`. `lib/crowdSourced/nights/shapes.ts`: `endsAt` comment.
- `lib/crowdSourced/server/nights.ts` `nightFor`: the startable-evening rule above.
- `lib/crowdSourced/tv.ts`: `nightInPlay(tv)` (phase `playing` or `break`).
- `lib/venueScreen.ts`: `selectAutoScreen` returns a night in play first; `selectScreen` (picked view) lets it beat the
  pre-game's last 15 min (Live Trivia active already goes through Auto); `getVenueScreenState(…, nightOnScreen)` reads
  Crowd Sourced under Live Trivia only when true; precedence comments updated.
- `app/api/venue-screen/state/route.ts`: parses `keep=night`. `lib/tvScreenPreload.ts` `venueScreenStateUrl({ keepNight })`.
  `components/venue-screen/VenueScreenClient.tsx`: the poll adds it when `memory.state` is a night in play.
- `lib/ownerScheduleForm.ts` `lengthLabel`: "up to 3 hours" (whole hours shown as hours).
- Docs: owner plan (D71 struck, D136–D142 rows, §9 bullet, open question 1, Standing rules for nights and the TV); this plan
  (status, D141/D142, Phase 2b "As built", open questions answered); `docs/live-trivia-pregame-and-display-cleanup-plan.md`
  and `docs/crowd-sourced-tv-display-plan.md` Standing rules (the new top of the TV order).
- Tests: `tests/lib.crowdSourced.night.test.ts` (a, b, c and rewrites of the old cut-off cases; the Wi-Fi simulation's
  `endsAt` escape removed), `tests/api.crowd-sourced-nights.test.ts` (e, everyone-gone sweep, D141 doors, latecomer),
  `tests/night-prize-awards.test.ts` (e for the hourly look; 90 → `windowMinutes`), `tests/lib.venueScreen-crowd-sourced.test.ts`
  (d, the order list, pick-up game fixtures for the old Live Trivia cases), `tests/lib.tvScreenPreload.test.ts`,
  `tests/lib.venueScreen-view.test.ts`, new `tests/lib.owner-schedule-night-block.test.ts` (overlap guard both ways),
  `tests/lib.owner-schedule-form.test.ts`, `tests/crowd-sourced-night-schedule.test.ts`.

### 5. Facts and traps
- A member's "last seen" (`crowd_sourced_night_json`) is the later of their night heartbeat and their seat in the night's
  games, so a team mid-game never looks gone to `everyoneGone`.
- The Prize sweep (`settleDueNights`) still lists nights 30 min past `ends_at` (now start + 3 h 30). A night still being
  played then is ticked once per 5-minute run, left alone, and counted neither settled nor failed (tested). An abandoned
  night now ends, and its Prize is paid, at start + 3 h 30 at the earliest instead of start + 2 h.
- Prize retirement already waits for an unfinished night (`readPrizeSchedules` counts open nights); now proven by a test.
- Old fixture trap: `tests/lib.venueScreen-crowd-sourced.test.ts`'s default `crowd` is a night in **playing**, so any old
  "Live Trivia wins" case had to move to a pick-up game fixture (`gameOf()`).
- A night stored by a 90-minute schedule (none exist in production) would keep its 90-minute block; nothing else changes.

### 6. Build, run, verify
`npx vitest run` (full: 725 files, 1 skipped, 10,301 tests pass), `npm run lint` (clean), `npx tsc --noEmit` (clean). Run against the old code
first, and failed: engine (a)–(c), the D141 doors test, the TV tests. Reasoned, not run on old code: the two (e) tests
(old code ends the night before round 2) and the overlap guard (at 90 min a Live Trivia 2 h in wouldn't collide). Not verified: a real TV switching from a night to Live Trivia (needs nights on and a real
schedule; belongs to the Ship rehearsal, which can't schedule nights while their switch is off).

### 7. Open questions
- Whether 15 minutes is the right "everyone's gone" time (plan's figure).

### 8. Recommended first steps for Phase 4
Read the Phase 3 handoff and `docs/crowd-sourced-mockups/BigClock.html` (looks A). Then `components/crowd-sourced/ScoreBar.tsx`,
`Countdown.tsx`, `components/venue-screen/crowdSourced/TvCsClockRing.tsx`, `TvCsBottom.tsx`, `TvCsRound.tsx`. Sonnet 5.5 / medium.

### Cost
No new cron, poll or paid call. The TV change adds no reads: a TV reads Crowd Sourced under Live Trivia only while it is
already showing a night, and such a TV polls at the night's 4 s pace, as it did before Live Trivia began. Longer nights mean
more of the existing requests, as the plan's cost note says (~+900 TV polls and ~+90 heartbeats per phone on a 2-hour,
3-team night); the sweep adds one small read per 5-minute run for a night still being played 3 h 30 after its start.
