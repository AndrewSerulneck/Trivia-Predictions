# TV remote control — Phase 5 handoff (menu and screen picker)

**Date:** 2026-12-13 · **Model:** Claude Sonnet 5.5 / high (as planned).

## For Andrew

- **What changed:** on the TV display, any remote button now opens a menu (your mockups 1 and 2). You pick what that
  TV shows: Auto, Live Trivia, Pick 'Em, Leaderboard, Prizes, Category Blitz or Snatchphrase. Change venue and Reload
  are under the tiles. The TV remembers its choice and sends it with every refresh.
- **Is it live?** No. It's committed on the branch only and ships in Phase 10. Even then, only TVs on app version
  1.1.0 (still in Amazon's review) get the menu.
- **Try it on your Mac:** with `npm run dev` running, open `http://localhost:3000/venue/<venue id>/screen?tvtest=1`.
  Arrows and Enter are the remote, Esc is Back, M is ☰.
- **Two limits for now:** Change venue forgets the venue at once, as the current TV menu does (Phase 7 replaces it).
  The screen choice is kept in the app's web storage only; if a TV's storage is cleared it goes back to Auto.
- **Cost:** no new jobs. One extra refresh when someone picks a screen.
- **Needs you:** nothing.

## For the next agent

### 1. Next phase

**Phase 6 — Reminders and auto-switch** (Sonnet 5.5 / high). Plan § Phase 6, decisions D4, D5, D16, D19, D21, mockup
frames 4–6. **Phase 8** (sales nearby list, Opus 5.5 / high) is independent and can also run now; Phase 7 (change
venue panel) is unblocked too. Out of scope for 6: the change-venue panel, anything in the shells, the engine's
precedence (Phase 4 already switches at 15 minutes).

### 2. Starting state

- Branch `feat/tv-remote-control`, local only, not pushed. This phase is one commit on top of `374950ce`.
- `docs/crowd-sourced-tv-display-plan.md` is untracked and belongs to another plan; leave it alone.
- Phase 3's store builds (Fire OS 1.1.0 vc5, Vega 1.1.0 b2) were in Amazon review at the start of this phase (not
  re-checked).
- No database, env var, cron, deploy or native change.

### 3. Decisions made in this phase (planner calls within the plan's rules)

- **`view=` on every poll of a menu-capable TV, `auto` included** (the plan's wording). Browsers and shells < 1.1.0
  send none. So Auto TVs and Silk displays at one venue use two shared-cache entries instead of one.
- **A menu pick never plays "We're live":** the first answer after a pick skips the go-live takeover.
- **Change venue** goes to `marketingHref("/tv-app?change=1")` (the host the shells start on) until Phase 7.
- **Keys during the intro stinger** open the menu underneath it; the hint waits for the stinger to end.
- **Focus:** opens on the TV's chosen tile; Left/Right stop at the row's ends; Down → Change venue; Up returns to the
  tile you left. A held OK never picks by repeating.
- D1 also says "plus the shell's copy": shells 1.1.0 expose no bridge method for the view, so there is none. Adding
  one needs a store release; not done.

### 4. Files

- `components/venue-screen/useTvMenu.ts` (new): `useTvMenu({ enabled, introPlaying })` → `{ available, view, menu,
  showHint, select }`, `moveTvMenuFocus`, `TV_MENU_IDLE_MS`, `TV_MENU_HINT_MS`. Registers the Back / ☰ hooks and the
  keydown listener; `enabled` is `poll`, so the Try demo has no menu.
- `components/venue-screen/TvMenu.tsx` (new): `TvMenu`, `TvMenuHint`, in 1920×1080 design px (`TvDesignFrame`), z 70
  (takeover 60, intro stinger 80).
- `components/venue-screen/TvRemoteRing.tsx` (new): the D16 remote icon.
- `components/venue-screen/VenueScreenClient.tsx`: `pollMemory` ref (the poll effect restarts when the view changes
  and asks at once).
- `components/venue-screen/TvCarousel.tsx`: `idle.heldSlide` → that one slide.
- `lib/tvApp.ts`: `TV_VIEW_STORAGE_KEY`, `readTvView`, `rememberTvView`, `isTvTestMode`, `tvRemoteMenuAvailable`,
  `installTvTestKeys`.
- `lib/venueScreenBrand.ts`: `SCREEN_FOCUS_RING` (moved from `TvConnectScreen`).
- `app/tv/[code]/route.ts`: forwards `tvtest=1` outside production. Its redirect uses `gameUrl`, so it stays on
  localhost only if the dev server's `NEXT_PUBLIC_SITE_URL` is local or the split is off with a local value (not
  checked: `.env.local` isn't readable). Use the `/venue/<id>/screen?tvtest=1` address.
- Tests: `tests/venue-screen-tv-menu.test.ts` (new, jsdom, the real display client), held-slide cases in
  `venue-screen-carousel`, the redirect case in `api.tv-display-code`, two source pins renamed
  (`lib.venueScreen-pregame`, `venue-screen-pregame-components`).

### 5. Facts and traps

- **For Phase 6, D21** (while a pop-up is up: OK shows the game, Back dismisses, arrows and ☰ open the menu): put it
  inside `useTvMenu`'s keydown and `back()`, which own every remote press. A second listener would double-handle.
- The hint sits bottom left (left 70, bottom 118). Phase 6's chip is also bottom left (bottom 100).
- Global button styles thin `font-black` on a `<button>`; set `fontWeight` inline on the TV.
- Fire OS takes Back and ☰ before the WebView sees them, so the page handles them only through the hooks.
- Scratch browser check: copy without `.env*`, symlink `node_modules`, `next dev --webpack`, patch the screen page's
  server read to a fixed idle state, fulfil `/api/venue-screen/state` with Playwright, block other origins.

### 6. Build, run, test — verified

- `npm run test`, `npm run lint`, `npx tsc --noEmit`: clean.
- Chromium at 1920×1080 on a scratch copy with mocked data and `?tvtest=1`: hint, menu, pick Pick 'Em (held, sends
  `view=pickem`), Change venue focused, Esc closes, Change venue lands on `/tv-app`; no page errors. Matches frames
  1, 2A, 2B, 2C.
- **Not verified:** a real Fire TV or Vega (arrows and OK reaching the display page; the Connect screen relies on the
  same keys), the phone remote app, `?view=` against production data.

### 7. Open questions

None.

### 8. Recommended first steps for Phase 6

1. Read `useTvMenu.ts`, then `lib/venueScreen.ts` `VenueScreenUpcoming` (`liveTrivia.gameId` is the once-per-game key).
2. "Show now" is `view = "live-trivia"` for one game only; don't write it with `rememberTvView`.
3. Model / effort: Sonnet 5.5 / high.
