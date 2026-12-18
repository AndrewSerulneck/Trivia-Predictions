# TV app smoothness — Phase 7 handoff

## For Andrew
Picking a screen from the TV's menu is now quick. While the highlight rests on a tile for a quarter of a second, the
TV quietly loads that screen. When you press the middle button, the new screen starts showing almost at once and
fades in over the old one in a quarter of a second. Measured on a computer slowed to a sixth of its speed: a pick
used to take up to 1.2 seconds (the old screen faded out, the stage went empty, then the new one faded in); now the
new screen is fully up in about 0.35 seconds. If you press before it has loaded, the old screen stays up until the new
one arrives (about 0.6 seconds), so the stage is never empty.

One small change you may notice: picking **Auto** now starts the rotation from its first slide. Before, it stayed on
the slide you were on (for example Prizes) for up to 15 seconds.

Cost: about one extra small request each time someone rests on a tile in the menu. No new scheduled jobs.
**Not live yet:** it ships with the rest of the branch, after the code review. Nothing needed from you for this
phase.

## For the next agent
1. **Next phase:** Phase 8, load-time jank (Opus 5.5 / high). It's conditional: do it only if long main-thread tasks
   (> 200 ms) remain in the first 5 s or while idle. No stick data exists yet (Phase 2 needs Andrew at the Fire OS
   stick), so start by measuring in throttled desktop Chrome with `?tvperf=1` (the readout counts long tasks) and decide
   do or skip with that evidence; record a one-line skip note in the plan if not needed. Out of scope: any store
   submission (D11), Phase 2.
2. **Starting state:** branch `feat/tv-smoothness`, local only, not pushed. Unpushed commits: Phases 3, 4, 5 code,
   Fire TV 1.1.1 (vc6) bump, Vega 1.1.2 bump, Phase 6, and this phase's commit ("TV smoothness Phase 7: …"). No data,
   migration, env var or deploy. Fire OS vc6 is in Amazon review (submitted 2026-12-18); Vega b4 `.vpkg` is built, not
   uploaded (held until Release, D11).
3. **Decisions:** D8 kept: the preload is the poll's own request (`venueScreenStateUrl`), and whatever the server
   answers is shown (a live game or the pre-game's last 15 minutes come back from the preload). Departures (recorded
   in the plan under Phase 7): closing the menu doesn't abort a preload on its way (only a move does); the short fade
   is used for every change of the asked-for view (menu pick, "Show now", a "Show now" ending, the stored choice
   restored at open), server-driven changes keep `ScreenTransition`; a pick landing on the same screen (same
   transition key, idle compares the held slide) updates in place with no fade; picking Auto starts its rotation
   fresh; a failed preload makes the pick fetch for itself.
4. **Files:**
   - `lib/tvScreenPreload.ts` (new): `TV_PRELOAD_REST_MS` 250, `TV_PRELOAD_FRESH_MS` 3000, `venueScreenStateUrl`
     (the one request builder for poll and preload), `requestVenueScreenState` (fetch + the poll's error rules),
     `createTvScreenPreloader` (`rest(url | null)`, `close()`, `take(url)`, `dispose()`; fetch injected).
   - `components/venue-screen/useTvScreenPreload.ts` (new): subscribes to `TvMenuFocusStore` (no React state, so a
     press still never re-renders the screen), maps focus → `TV_VIEWS[focus]`, skips the view the poll already asks
     for (`shownViewRef`), adds a 10 s timeout, marks `preload <view>` in the perf readout.
   - `components/venue-screen/VenueScreenClient.tsx`: the poll's `load(preloaded)` takes the preload on a pick
     (`preloader.take(url)`), `polledView` ref, `pickSwapKey`, `ScreenLayer` (framer `motion.div`, `absolute inset-0
     flex flex-col`, `data-testid="tv-screen-layer"`, `data-phase` still/out/in, 0.25 s opacity, 0 under reduced
     motion), `layers` state `{ gen, leaving }` rendered as **one keyed list** so the screen on show keeps its
     instance; `endPickFade` on the fade's end, with a 1 s backstop; `tvPerfMark("shown")` at the fade's end.
   - Tests: `tests/lib.tvScreenPreload.test.ts` (10), `tests/tv-screen-switching.test.ts` (13: rest, abort on move,
     no request at a preloaded pick, overlap then one layer, no empty stage, pick during preload, stale preload,
     server's answer wins with no takeover, same-screen pick in place, poll continues, source pins).
   - Docs: plan (status, phase row, Phase 7 note), a standing-rules line in `docs/tv-remote-control-plan.md`.
5. **Traps:**
   - The layers must stay one keyed array (`[...leaving, current].map(… key={gen})`). Two separate JSX slots would
     remount the screen on show at every pick (its carousel would jump to slide 1 mid-fade).
   - `ScreenBody` props must stay primitives or the polled state (Phase 6's render-count test still guards it).
   - Every screen now sits in an `absolute inset-0` layer; screenshots before/after of the pre-game screen are
     identical, but a new screen that relied on being an in-flow child of the stage would need checking.
   - Idle polls are 20 s (`IDLE_POLL_MS`), so a test of "the poll carries on" must advance a full interval.
   - Scratchpad clone setup: rsync with `--exclude=native` also drops `components/native` (the root layout imports
     it); exclude `/native` (anchored) instead.
6. **How it was verified:** `npm run test` (10,267 pass, 13 skipped), `npm run lint`, `npx tsc --noEmit` clean.
   Browser: scratchpad clone (no `.env.local`, dummy `NEXT_PUBLIC_SUPABASE_*` in `.env.development.local`), throwaway
   page `app/venue/[venueId]/screen/check/page.tsx` rendering `VenueScreenClient` from the `idle, game in 3 h, full
   carousel` fixture, `next dev --webpack -p 3101`, Playwright Chromium 1920×1080 with the TV user-agent, state API
   mocked at 200 ms, CDP CPU ×6. Enter → new screen fully shown (target selector at opacity ≥ 0.99, old one gone, one
   layer), 12 picks each: preloaded median 355 / worst 381 ms (first frame 49 / 101), 0 requests at the pick; not
   preloaded 585 / 595 (first frame 254 / 260). Old code: 1,160–1,197 ms for Category Blitz waiting → Live Trivia
   pre-game, ~250 ms hard cut for mode changes, 12–14 s for Prizes → Auto. **Unverified:** a real stick (Phase 2/11),
   Silk/Vega WebViews, the fade's look on a TV.
7. **Open for Andrew:** Phase 2 session (Fire OS stick), watch the intro video (Phase 3), hold Vega b4 until Release.
8. **First steps for Phase 8:** read the plan's Phase 8; in a scratchpad clone open the display with `?tvperf=1`
   under CPU ×6 and read the readout's long tasks for the first 5 s and 30 s idle (with the intro on and with
   `intro=skip`). If none > 200 ms, write the skip note and go to CR1. Model: Opus 5.5 / high.
