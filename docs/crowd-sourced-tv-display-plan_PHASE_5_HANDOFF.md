# Crowd Sourced TV display — Phase 5 handoff (TV screens B: halftime to rematch)

## For Andrew

The bar's TV now draws the rest of a game in the new look: **halftime** (a tug bar pulled toward the leader), **Closing
Time** (a neon sign, a lamp lighting as each player locks in, then both teams' answers side by side with the best ones
doubled into the score), the **winner** (team colour floods the screen, players, MVP, best answer, confetti), a tie, a
forfeit, and **"Run it back?"** with a QR code.

**Not live.** Committed on a local branch, not pushed; it ships with the rest of this plan in one go. Checked in a desktop
browser with real game states, not on a TV (Phase 8).

**Database (both applied to production, 2026-12-14):**
- The TV channel rule you asked for. Anyone can listen to a bar's TV channel, only our server can send. 15 checks passed.
- A small fix I found while building: if a rematch started within a minute, the TV would have jumped back to the old
  result and missed the start. The read now drops the old result once a newer game starts.

**Cost:** nothing today. Once live, about $0.002 per game with a TV; at 100 games a day, $6 a month at most. The channel
rule makes this slightly cheaper than without it (the TV checks every 10 s instead of every 2 s). Plan §7.

**Needs you:** nothing required. Say if you want either choice changed (plan D14): the winner stays up for 20 seconds, and
"Run it back?" opens the game's start screen because no join code exists until a player taps Rematch.

## For the next agent

### 1. Next phase
**Phase 6** (Opus 5.5 / medium): four synthesized sound cues, a partner switch (default off), silent fallback. Plan §9.
Out of scope: any screen change, a game night's standings (D12). Then CR1 (Opus 5.5 / high), then Ship.

### 2. Starting state
- Worktree `.claude/worktrees/cs-tv-display`, branch **`feat/crowd-sourced-tv-display`**. Phase 5 is one local commit on
  top of Phase 4's `8a1fd849`. Nothing pushed or deployed.
- Production database: `20261214011219_crowd_sourced_tv_channel.sql` and `20261214130753_crowd_sourced_tv_rematch.sql`
  applied 2026-12-14; `supabase db push --dry-run` was clean before each and listed only that file. No data written.
  Undo: `drop policy "crowd_sourced_tv_listen" on realtime.messages;` / re-run the function from
  `20261214011217_crowd_sourced_tv_lobby.sql` as a new migration.
- The main checkout (`feat/tv-remote-control`) still has an untracked, older copy of this plan; nothing in it to merge.
- Phase 4's last test ("keeps the stage's words clear") was committed on its own as `83c3f005`, just before Phase 5's commit.

### 3. Decisions made here
- **D14** (plan §2): 20 s for the winner, then "Run it back?"; its QR is `play.../crowd-sourced`; the TV follows an open
  lobby after those 20 s; a newer started game retires the result. Ties read "Both teams win" (the mockup's words).
- The TV now draws every phase itself. The Phase 15 finale, `tvWords`, `tvFinish` and `CrowdStage`'s `fit="tv"` are gone.

### 4. Files
- `lib/venueScreenCrowdSourcedFinale.ts` (pure): `halftimeShot/Play`, `signShot/Play`, `askShot/Play`, `revealShot/Play`,
  `endShot/Play`, `rematchShot/Play`, `tvRunItBack`, `tvRoster`.
- `lib/venueScreenCrowdSourcedRound.ts`: `TvPlay<S>` / `fitTvPlay<S>` are generic; `tvWholeScreen` is every game screen
  but an abandoned one.
- `components/venue-screen/crowdSourced/`: `useTvCsPlay(tv, picture, plays, moment?)` (generic; `picture` and `plays`
  must be module functions), `TvCsHalftime`, `TvCsClosing` (sign, ask), `TvCsClosingReveal`, `TvCsClosingFrame`,
  `TvCsEnd`, `TvCsRematch`, and shared `TvCsSide`, `TvCsClockRing`, `TvCsJoinQr`.
- `components/venue-screen/CrowdSourcedTvScreen.tsx`: only routes. `lib/crowdSourced/server/tv.ts` `tvFrom`: follows the
  lobby after `celebrateMs`. `lib/crowdSourced/rules.ts`: `CROWD_SOURCED_TV.celebrateMs`.
- `lib/venueScreenDebug.ts`: `?mode=crowd-sourced-{halftime,closing-intro,closing,closing-reveal,winner,tie,forfeit,rematch}`.
- `scripts/test-crowd-sourced-channels.cjs` now checks the TV channel too.
- Tests: `tests/venue-screen-crowd-sourced-finale.test.ts` (new), `tests/crowd-sourced-tv.test.ts` (rematch lobby, rematch
  start, a game already in play).

### 5. Traps
- A screen that animates its parts in keys that subtree on `pending`, so it mounts at the play's first picture. Without the
  key, framer animates from the settled picture back to the start.
- `closing.result.best[team].points` is already doubled; `judged[].points` is not.
- `next dev` in the worktree needs `--webpack` (Turbopack refuses the linked `node_modules`). Venue `brunswick-grove`
  works with no `.env.local`. Another worktree had port 3417; this phase used 3517 and stopped it.
- To watch plays: open the screen without `?mode=`, then `page.route("**/api/venue-screen/state*")` and fulfil with
  `tvView` states from the engine, one at a time.
- Under reduced motion every display screen logs a hydration mismatch from `ScreenTransition` (older than this plan; CR1
  may look).

### 6. Verified
- `npx tsc --noEmit` clean; `npm run lint` clean; `npm run test` 707 files passed, 1 skipped (9,950 tests) before the
  rematch migration and its two tests, which then passed with `tests/crowd-sourced-tv.test.ts` (25);
  `npm run test:crowd-sourced-sql` all passed.
- Browser (headless Chromium, 1920×1080): all eight fixtures (nothing under 28 px); real engine states played from
  halftime to "Run it back?"; reduced motion; frame times at 6× CPU throttle median 8 ms, p95 ≤ 17 ms, worst 35 ms.
- Production, read-only: channel checks (15 passed); `crowd_sourced_tv` answers the service key and refuses the public key.
- **Not verified:** a real TV or Fire TV Stick, the QR from across a room, a live Realtime message to a real TV.

### 7. Open questions
Any change Andrew wants to D13/D14. After Phase 6: keep sound or drop it (plan §8).

### 8. First steps for Phase 6
Read plan §9 Phase 6 and parent plan §4 (no buzzer or "ding" imitation). Find the display settings on `/owner`. Play cues
only where a moment is claimed (`useTvCsPlay`, `useFx`), never on the dashboard preview.
