# TV remote control — Phase 4 handoff (display engine)

**Date:** 2026-12-13 · **Model:** Claude Opus 5.5 / high (as planned).

## For Andrew

- **What changed:** the TV's "brain" now understands a TV that picked its own screen. It keeps Live Trivia on every
  TV from 15 minutes before a game through the final standings, then goes back to the picked screen. It also sends the
  data the reminder pop-ups will need, and the Category Blitz / Snatchphrase waiting screens are built (as in your
  mockups 7A / 7B).
- **Is it live?** No. It's committed on the branch only. Nothing changes on any TV until the menu (Phase 5) exists and
  the batch ships (Phase 10). A TV that never picks a screen shows exactly what it shows today; a test pins that.
- **Cost:** no new requests, reads or jobs. A TV set to Pick 'Em / Leaderboard / Prizes reads the same idle data an
  Auto TV reads when idle. Baseline recorded below.
- **Needs you:** nothing.

## For the next agent

### 1. Next phase

**Phase 5 — Menu overlay and screen picker** (Sonnet 5.5 / high): register `window.HightopTvRemote` on a ≥ 1.1.0
shell, the menu, `readTvView` / `rememberTvView` in `lib/tvApp.ts`, send `&view=` on every poll, hold `idle.heldSlide`
in the carousel, the menu hint, `?tvtest=1`. Plan § Phase 5. **Phase 8** (sales nearby list, Opus 5.5 / high) is
independent and can also run now. Out of scope for Phase 5: reminders (6), change venue panel (7).

### 2. Starting state

- Branch `feat/tv-remote-control`, local only, not pushed. This phase is one commit on top of `390b0710` (see
  `git log`). Phase 3's store builds (Fire OS 1.1.0 vc5, Vega 1.1.0 b2) are still in Amazon review.
- `docs/crowd-sourced-tv-display-plan.md` is untracked and belongs to another plan; leave it alone.
- No database, env var, cron, deploy or native change.

### 3. Decisions made in this phase (planner calls within the plan's rules)

- **Waiting screen built here**, not left for Phase 5: the engine now returns `mode: "waiting"`, so the client had to
  draw it. It reuses the pre-game's three steps (`TvJoinSteps`).
- **Live Trivia screen:** pre-game for the whole hour (as planned); otherwise it holds the "Next Live Trivia" slide;
  with no game ahead it falls back to Auto (D11).
- **A game switched off** (Category Blitz `VENUE_SCREEN_CATEGORY_BLITZ_ENABLED`, Snatchphrase
  `NEXT_PUBLIC_SNATCHPHRASE_ENABLED`) sends its picked screen to Auto, not a waiting screen.
- **Held slide with nothing to show → Auto** (D11), which may then show a Category Blitz round in play (Auto's
  precedence). D5 is not broken: Auto is what D11 says to show.
- **`upcoming.liveTrivia` adds `gameId`** (`scheduleId:occurrenceDate`) beyond the plan's `{ startsAt, title }`: Phase
  6 needs a stable key for "once per game" reminders and `useFxMoment` keys. Null during a game and when the start has
  passed.
- **`upcoming` is optional on the TypeScript type** (demo and ~10 test fixtures build states without it) but every
  engine answer carries it; `?mode=` fixtures copy the real one.
- **Waiting mode is cached like idle** (`s-maxage=15`) and polls like idle (20 s).
- **Idle/waiting polls also wake at the 15-minute edge** (in addition to the 60-minute one), view-agnostic: on Auto
  that edge is never reached from idle, so Auto's pacing is unchanged; a held TV makes one extra early poll per game.
- `isGoLiveTransition` counts `waiting` as a waiting screen, so a round starting on a waiting TV gets the go-live burst.

### 4. Files

- `lib/tvView.ts` (new): `TV_VIEWS` (menu order, D12 excludes Squares/Bracket), `TvView`, `DEFAULT_TV_VIEW`,
  `isTvView`, `parseTvView` (case-insensitive, unknown → `auto`), `TvWaitingGame`.
- `lib/venueScreen.ts`: types `VenueScreenUpcoming`, mode `waiting`, `idle.heldSlide?`, input `view` and
  `snatchphraseEnabled`. `selectVenueScreenState` = `selectScreen(view)` + `upcomingOf`. Auto is `selectAutoScreen`
  (today's body, unchanged, now built from shared builders `pregameScreen`, `categoryBlitzScreen`,
  `snatchphraseScreen`, `idleScreen`). `venueScreenWillBeIdle(input)` = the same selection with held slides assumed
  present; `getVenueScreenState(venueId, nowMs, view)` uses it to decide the idle reads (precedence stays in one place,
  D10). "Next Live Trivia" is never assumed (no read needed to know it).
- `app/api/venue-screen/state/route.ts`: `?view=` parsed, passed in, counted; `waiting` cacheable.
- `lib/venueScreenUsageCounter.ts`: `view:<name>=<n>` tokens after the mode counts.
- `lib/venueScreenTiming.ts`: `waiting` in `isGoLiveTransition`, poll pacing (both edges), debug modes
  `category-blitz-waiting` / `snatchphrase-waiting`. `lib/venueScreenDebug.ts`: those fixtures; `upcoming` rides along.
- `components/venue-screen/TvGameWaiting.tsx` (new); `TvLiveTriviaPregame.tsx` exports `TvJoinSteps` /
  `TvJoinGameKey` (kept in that file so its contract tests still read it); `VenueScreenClient.tsx` renders `waiting`
  (game theme, header label, burn-in shift, no twinkles, no corner QR).
- Tests: `tests/helpers/venueScreenFixtures.ts` (20 named inputs), `tests/fixtures/venue-screen/auto-golden.json`
  (generated from the pre-change engine), `tests/lib.venueScreen-view.test.ts` (105 cases: golden, precedence table
  per view, D11 fallbacks, 15/60-min edges, return after final, `upcoming` on every case × view, `view` parsing,
  route contract, waiting pacing, read gating), `tests/venue-screen-waiting-components.test.ts`. Updated: counter line
  (`lib.venueScreenCarousel`), twinkle regexes (`venue-screen-carousel`, `venue-screen-pregame-components`),
  `venue-screen-reliability` (type).
- Docs: plan (status, table, Phase 4 *as built*, Phase 5 note, standing rule), `SYSTEM_CONTEXT.md` (one line).

### 5. Facts and traps

- The golden file must not be regenerated casually: it's the "Auto unchanged" proof. If Auto is *meant* to change,
  regenerate it in its own commit with the reason.
- `selectVenueScreenState`'s `snatchphraseEnabled` defaults to the env flag (off in tests); the view tests pass `true`.
- Scratch browser check: Turbopack refuses a symlinked `node_modules` ("points out of the filesystem root"); use
  `next dev --webpack`. An rsync `--exclude native` also drops `components/native`; anchor it (`/native`).
- Full `npm run test` once failed `tests/api.crowd-sourced-nights.test.ts` ("starts on a request once it is time…")
  under load; it passes alone (41/41). Unrelated to this phase; looks like a timing flake.

### 6. Build, run, test — verified

- `npm run test`: 9,954 passed (the one flake above), `npm run lint` clean, `npx tsc --noEmit` clean.
- Screenshots of both waiting screens at 1920×1080 from a scratchpad copy (no `.env.local`, demo patched in the copy
  only, all other origins blocked): match frames 7A / 7B (title gradient per game, three steps, one QR).
- Not verified: a real TV; a real `?view=` poll against production data (no client sends it yet).

**Cost baseline (Phase 12 compares):** MCP `get_runtime_logs`, project `prj_yjIvzEUquV1gPWBsgOIluVp8v1ci`, query
`[tv-state]`, last 23 h at 2026-12-14 01:34 UTC: 24 lines, all from one deployment, first at 22:20 UTC (a TV came on
~22:10). **485 origin requests in ~204 minutes ≈ 2.4 / minute, 100% `idle`**, avgMs 365–471 (max 801), avgBytes
2,990–4,950. No `view:` tokens yet (the counter change isn't deployed); after Phase 10 every line carries `view:`.
Compare rates, not totals (fire-tv F19).

### 7. Open questions

None.

### 8. Recommended first steps for Phase 5

1. Read `components/venue-screen/VenueScreenClient.tsx` (poll loop builds `URLSearchParams`; add `view` there) and
   `TvCarousel.tsx` (`nextCarouselSlide`; with `state.idle.heldSlide`, show only that slide).
2. `lib/tvApp.ts`: `readTvView` / `rememberTvView` (localStorage, parsed with `parseTvView`), `tvAppHasRemoteHooks`
   gate, `registerTvRemote`.
3. Menu tiles come from `TV_VIEWS`. Model / effort: Sonnet 5.5 / high.
