# TV remote control — Phase 6 handoff (reminders and pop-ups)

**Date:** 2026-12-14 · **Model:** Claude Sonnet 5.5 / high (as planned).

## For Andrew

- **What changed:** a TV set to another screen now gets your mockup frames 4–6. A Live Trivia pop-up drops in 60 and
  30 minutes before a game, then leaves a countdown in the bottom-left corner. At 15 minutes a short title card plays
  and the pre-game screen takes over. When someone starts Category Blitz or Snatchphrase, a pop-up says so.
- **One choice I made:** pressing the middle button on a pop-up shows that game **for now only**. The TV goes back to
  its own screen after Live Trivia's final standings, or once nobody has played the other game for 15 minutes. Picking
  from the menu is still what changes a TV for good. Say if you'd rather the button change it for good.
- **Is it live?** No. It's committed on the branch only and ships in Phase 10. Only TVs on app version 1.1.0 get it.
- **Try it on your Mac:** `npm run dev`, open `http://localhost:3000/venue/<venue id>/screen?tvtest=1`, pick Pick 'Em
  from the menu. A pop-up needs a real game coming up within the hour, or someone playing.
- **Cost:** no new requests, reads or jobs. Pressing the button on a pop-up asks once, at once.
- **Needs you:** nothing.

## For the next agent

### 1. Next phase

**Phase 7 — Change venue in the menu** (Sonnet 5.5 / high). Plan § Phase 7, decisions D8 / D17, mockup frames 3A and
3C. **Phase 8** (sales nearby list, Opus 5.5 / high) is independent and can also run now. Out of scope for 7: the
phone's nearby list (8), anything in the shells, the pop-ups.

### 2. Starting state

- Branch `feat/tv-remote-control`, local only, not pushed. This phase is one commit on top of `2d9a0b37`.
- `docs/crowd-sourced-tv-display-plan.md` is untracked and belongs to another plan; leave it alone.
- Phase 3's store builds (Fire OS 1.1.0 vc5, Vega 1.1.0 b2) were in Amazon review on 2026-12-13 (not re-checked).
- No database, env var, cron, deploy or native change.

### 3. Decisions made in this phase (planner calls within the plan's rules)

- "Show now" is never written to `tp_tv_view`. Live Trivia: holds `view=live-trivia` for that `gameId`; ends when the
  server no longer shows or lists that game (60 s grace after the start). A game: holds `view=<game>` until the game has
  been quiet for 15 minutes. A menu pick ends either. A new pop-up's "Show now" replaces it.
- A reminder is due from its edge until the next one: a TV switched on at 45 minutes gets the 60-minute one, at 20 the
  30-minute one, inside 15 none. Once per `gameId:lead` per page load.
- Game pop-ups: never on Auto, never for the game the TV is set to or showing, never over a Live Trivia pre-game or
  game. One pop-up at a time, Live Trivia first; a waiting one drops in a second after the other leaves.
- Screens under the intro stinger don't count as "seen" (a reload opens on the server's Auto render).
- Pop-ups wait while the intro or the menu is up. The chip waits out the menu hint's 5 s (same corner).
- The title card plays only on a real switch to the pre-game at ≤ 15 minutes (server times).

### 4. Files

- `lib/tvReminders.ts` (new, pure): `reduceTvReminders(memory, action)` with `tick` / `accept` / `dismiss` / `picked`,
  `tvReminderChip`, `TV_POPUP_MS`, `TV_REMINDER_LEADS_MS`, `TV_SITTING_QUIET_MS`, `TV_START_GRACE_MS`.
- `components/venue-screen/useTvReminders.ts` (new): holds the memory, returns `{ view, popup, chip, switchCard }`, and
  fills `controlsRef` (`TvPopupControls`) for the remote.
- `components/venue-screen/TvReminders.tsx` (new): `TvReminderPopup` (z 50), `TvReminderChip` (z 40), `TvSwitchCard`
  (1.4 s). One-shot glow, shine and card claim through `useFxMoment` (`popup:<key>`, `switch:<gameId>`).
- `components/venue-screen/useTvMenu.ts`: takes `popupRef`. OK on a pop-up shows the game, Back dismisses it
  (`back()` → `true`), arrows / ☰ open the menu and dismiss it.
- `components/venue-screen/VenueScreenClient.tsx`: the poll's `view` is now `tvReminders.view`; `nowMs` moved up.
- `components/venue-screen/TvMenu.tsx`: `TILES` → exported `TV_MENU_TILES` (pop-up icons).
  `lib/venueScreenIdleLine.ts`: `clockTime` exported.
- Tests: `tests/lib.tvReminders.test.ts` (rules and edges), `tests/venue-screen-tv-reminders.test.ts` (the real display
  client with remote keys).

### 5. Facts and traps

- `useFx` / `useFxMoment` work only inside `<FxProvider>`, which `VenueScreenClient` itself renders: a hook in that
  component's body gets the no-op. Keep moments in child components.
- framer's `AnimatePresence` never finishes an exit in jsdom; the display test mocks it to pass children through.
- `snatchphraseLive` is false during a Live Trivia game and the last 15 minutes (the room isn't read then), so a long
  game can end a Snatchphrase sitting. Harmless.
- A TV showing a live game after "Show now" polls at the game's pace (1 s in a round), as an Auto TV does.
- Scratch browser check: copy without `.env*`, symlink `node_modules`, `next dev --webpack` on a free port (3417 was
  taken), stub the screen page and `/api/venue-screen/state` in the copy from `applyVenueScreenDebugMode`, block other
  origins, set `localStorage.tp_tv_view` and use `?tvtest=1`.

### 6. Build, run, test — verified

- `npm run test`: 10,019 passed, 13 skipped. `npm run lint`, `npx tsc --noEmit`: clean.
- Chromium 1920×1080, mocked data: Live Trivia pop-up, chip, both game pop-ups, title card, then the pre-game; no page
  errors. Matches frames 4B, 4C, 6A, 6B, 5B, 5C.
- Same copy, final code, real key presses: OK on each pop-up sends the game's `view` and leaves `tp_tv_view` alone; Esc
  dismisses; an arrow swaps the pop-up for the menu.
- **Not verified:** a real Fire TV or Vega (animation smoothness, the middle button), and real `upcoming` data from
  production.

### 7. Open questions

None blocking. The "Show now is temporary" call is stated to Andrew above.

### 8. Recommended first steps for Phase 7

1. `useTvMenu.ts` `select(TV_MENU_CHANGE_VENUE)` still goes to `marketingHref("/tv-app?change=1")`: replace with the
   panel.
2. Read `components/venue-screen/TvConnectScreen.tsx` (pairing QR, typed code, focus) and `lib/tvApp.ts`
   `rememberTvVenueId`. While the panel is open, pop-ups should wait, as they do for the menu (`menuOpen`).
3. Model / effort: Sonnet 5.5 / high.
