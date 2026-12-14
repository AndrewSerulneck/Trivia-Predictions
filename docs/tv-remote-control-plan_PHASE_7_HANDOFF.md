# TV remote control: Phase 7 handoff (Change venue in the menu)

**Date:** 2026-12-14 · **Model:** Claude Opus 5.5 (the plan names Sonnet 5.5 / high; the session ran on Opus).

## For Andrew

- **What changed:** pressing **Change venue** in the TV's menu now opens your mockup frame 3A on the TV: the QR on the
  left ("Scan with your phone / to see the venues near you") and the 4 code boxes on the right. Scanning the QR with a
  phone and tapping a venue switches the TV right away. Typing a display code first shows "Connect to Murphy's
  Taproom?" with **Connect** and **Cancel** (frame 3C).
- **Safer than before:** the TV keeps its current venue until a new one is confirmed. Back takes you to the menu, and
  the TV goes on showing the same bar. Before this, Change venue made the TV forget its venue first.
- **It closes itself:** after 10 minutes (when the QR's code runs out), so a TV left on this screen goes back to the
  display.
- **Is it live?** No. It's committed on the branch only and ships in Phase 10. Only TVs on app version 1.1.0 get it.
- **Try it on your Mac:** `npm run dev`, open `http://localhost:3000/venue/<venue id>/screen?tvtest=1`, press an
  arrow, go down to Change venue and press Enter. Enter on the boxes lets you type a code. Escape is Back.
- **Cost:** the same as the Connect screen: one code, then one check every 3 seconds only while the panel is up.
  A typed code is one lookup, as before.
- **Needs you:** nothing.

## For the next agent

### 1. Next phase

**Superseded 2026-12-14:** Andrew rewrote Phase 8 after this note. It is now "Nearby venues on the TV, for anyone
who scans" (plan D22–D25 and § Phase 8): no admin path, no frame 3B, and it *does* change the TV (the panel and the
first-time Connect screen show the list). Follow the plan, not the old wording below. Then Phase 9 (code review of
3–8, Opus 5.5 / high). The panel's copy "to see the venues near you" still fits.

### 2. Starting state

- Branch `feat/tv-remote-control`, local only, not pushed. This phase is one commit on top of `3e6d1b3b` (Phase 6).
- `docs/crowd-sourced-tv-display-plan.md` is untracked and belongs to another plan. Leave it alone.
- No database, env var, cron, deploy or native change. The store builds from Phase 3 (Fire OS 1.1.0 vc5, Vega 1.1.0
  b2) were not re-checked.

### 3. Decisions made in this phase (planner calls within D8 / D17)

- **The panel lives on the display page**, not on `/tv-app?change=1`. That route forgets the venue before anything is
  picked. It stays for old shells' native ☰ dialog (plan item 4). Nothing in the shells changed.
- **QR scan: no confirm on the TV.** The phone's Connect tap is the confirm. **Typed code: always confirm**, even when
  it's the TV's own venue (Connect then just reloads the display).
- **Back:** confirm → code entry; panel → the menu with focus on Change venue. **☰** closes the panel and the menu.
- **An expired code closes the panel** and does not renew it. A failed create shows "Can't connect. / Press the middle
  button to try again" (D16: never "OK" in this panel), and the middle button retries, respecting `Retry-After`. If
  there is no press for 10 minutes (`TV_CHANGE_VENUE_IDLE_MS` = `TV_PAIR_TTL_MS`), the panel closes.
- **The picked screen (`tp_tv_view`) is kept** across a venue change, because the choice belongs to the TV (D1).
  Andrew could ask for a reset to Auto instead. That would be one `rememberTvView("auto")` in `TvChangeVenue.connect`.
- **The first-time Connect screen (`/tv-app`) is unchanged**: its typed code connects with no confirm, as in the
  fire-tv plan.
- Pop-ups wait while the panel is up: `menuOpen` passed to `useTvReminders` now includes it.

### 4. Files

- `components/venue-screen/TvChangeVenue.tsx` (new): the panel. Steps `entry` → `checking` → `confirm` →
  `connected`. It exposes `TvChangeVenueControls { key, back }` through `controlsRef`, which `useTvMenu` calls. Only
  the hidden code input takes DOM focus, and only on the middle button (a focused input opens the TV keyboard).
  `connect()` = `rememberTvVenueId` (bridge + localStorage) → "Connected." → `location.replace(tvDisplayHref(id))`
  after `TV_CONNECTED_HOLD_MS`.
- `components/venue-screen/useTvPairing.ts` (new): the QR's create + 3 s status poll, moved out of `TvConnectScreen`
  unchanged. Returns `{ pairing, createPairing, canRenew }`.
- `components/venue-screen/TvConnectScreen.tsx`: uses the hook. It now exports `TvOptionTag`, `tvOptionCardStyle`,
  `TvPairingQr` (was `QrSlot`; it gained `size` and `renew` copy props), `TvConnectedNotice` and `TV_CONNECTED_HOLD_MS`.
- `components/venue-screen/useTvMenu.ts`: `select(TV_MENU_CHANGE_VENUE)` opens the panel. While the panel is open,
  Enter and arrows go to `changeVenueRef.current.key()`. `back()` and `menu()` behave as described in §3. The hook
  returns `changeVenueOpen`, `changeVenueRef` and `closeChangeVenue`. The `marketingHref` import was removed.
- `components/venue-screen/VenueScreenClient.tsx`: renders `<TvChangeVenue>` after the menu (z 70) and holds
  pop-ups while it's open.
- `lib/displayCodeLookup.ts`: new `findVenueByDisplayCode` → `{ id, name }` (`display_name` if set, else `name`). It
  is the same one indexed read. `findVenueIdByDisplayCode` is untouched; `/tv/<code>` uses it.
- `app/api/tv-app/display-code/route.ts`: answers `{ ok, venueId, venueName }`. `lib/tvConnectShared.ts`:
  `TvDisplayCodeResult` gained `venueName`.
- `lib/tvApp.ts` `installTvTestKeys`: M typed into an input is a letter, not ☰ (codes can contain M).
- Tests: `tests/venue-screen-tv-change-venue.test.ts` (new, 13 tests: panel, Back / ☰, poll stops, expiry, retry and
  idle close, QR switch with bridge sync, confirm, Cancel / Back, unknown and malformed code, test-mode M).
  `tests/api.tv-display-code.test.ts` (lookup), `tests/api.tv-app.test.ts` (new field),
  `tests/tv-app-contract.test.ts` (poll rules now read `useTvPairing.ts`), `tests/venue-screen-tv-menu.test.ts`
  (Change venue opens the panel).

### 5. Facts and traps

- jsdom's `location.replace` can't be redefined or spied on. The tests `vi.stubGlobal("location", …)` after the
  display mounts, as the menu test does.
- `useTvMenu`'s window keydown handler calls `preventDefault` on Enter and arrows even while the code input has focus.
  That's harmless: no form, and the caret doesn't matter. On a Fire TV, Android keeps the remote's middle button for
  itself while an input is focused, and the on-screen keyboard eats Back. Four typed characters submit on their own.
- `TvChangeVenue` reads `stepRef` after an `await`. TypeScript narrows it, hence `(stepRef.current as Step)`.
- The panel's text is in 1920×1080 design pixels (`TvDesignFrame`), like the menu. Inline styles are allowed in
  `components/venue-screen/*`.

### 6. Build, run, test: verified

- `npm run test`: 10,034 passed, 13 skipped (706 files). `npm run lint` and `npx tsc --noEmit` are clean.
- **Not verified:** the panel in a real browser or on a real Fire TV or Vega (layout at 1920×1080, the on-screen
  keyboard on the code boxes, and the QR scan from a real phone). By arithmetic, the cards fit the 1080 px height
  with about 80 px to spare. Phase 11 covers the device check.

### 7. Open questions

None blocking. Andrew may choose to reset the picked screen to Auto on a venue change (§3).

### 8. Recommended first steps for Phase 8

*Superseded 2026-12-14; see plan § Phase 8 (rewritten). Steps 1 and 3 still apply; step 2 doesn't (the TV needs the
nearby list), and the admin files are no longer needed.*

1. Read `app/owner/display/connect/page.tsx`, `lib/tvConnect.ts` (`claimTvPairing`) and `lib/adminSession.ts` /
   `lib/adminAuth.ts`. Then read the AZ1 contract test, `tests/tv-connect-signin-only-contract.test.ts`.
2. The TV side needs nothing more: a phone claim reaches the panel through `useTvPairing`'s status poll.
3. Model / effort: Opus 5.5 / high.
