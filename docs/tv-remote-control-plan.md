# Hightop Challenge TV: remote control (screen picker, game reminders, change venue)

**Status (2026-12-13):** Phase 1 done (mockups: https://claude.ai/artifact/33GRxaPLkiWEzzHVxiBSZ3). Phase 2 done: Andrew
approved the mockups as drawn (D18–D21). **Phase 3 done:** both shells ask the page about Back and ☰ first; **Fire OS
1.1.0 (vc5) and Vega 1.1.0 (build 2) submitted to Amazon 2026-12-13**, awaiting review; `npm run fire-tv:dev` added.
**Phase 4 done (2026-12-13):** the engine takes `view`, switches set screens to the pre-game at 15 minutes, sends
`upcoming`, and draws the Category Blitz / Snatchphrase waiting screen. **Phase 5 done (2026-12-13):** the menu, the
screen picker, the menu hint and keyboard test mode; a picked screen is sent on every refresh and holds its slide.
**Phase 6 done (2026-12-14):** the Live Trivia reminders and chip, the Category Blitz / Snatchphrase pop-ups and the
15-minute title card. **Phase 7 done (2026-12-14):** Change venue is a panel on the display (QR or typed code with
"Connect to <name>?"); the TV keeps its venue until one is confirmed. **Phase 8 done (2026-12-14):** anyone scans the
QR with no sign-in, the phone sends its location, and the TV lists the venues players can see within 100 m (Add Venue
ones included) for the remote to pick, on both the Change venue panel and the first-time Connect screen (D22–D25).
Migration `20261214133740_tv_pairing_nearby` **applied to production**. **Phase 9 done (2026-12-14):** code review
of Phases 3–8, five findings (none live, none a security hole), written up as remedial phases **9.1–9.5, awaiting
Andrew's OK**. **Phase 9.1 done (2026-12-14):** a venue whose display is off is never listed nearby or connected by
typed code. **Phase 9.2 done (2026-12-14):** a rate-limited scan says to type the code; Escape works over the list in
keyboard test mode. **Phase 9.3 done (2026-12-14):** five function declarations are arrow functions (no behaviour change).
**Phase 9.4 done (2026-12-14):** one remote press does one thing: the shells tell the page their deadline and a page asked
too late leaves the press to the shell; the shells wait 1 s, not 300 ms (checked on the Android TV emulator). The shell
half reaches TVs with 9.5's 1.1.1 release. **Phase 9.5 half done (2026-12-14):** Vega 1.1.0 is live; **Vega 1.1.1
(build 3) submitted**; Fire OS 1.1.1 waits on Amazon approving 1.1.0 (vc5, still in review).
`docs/tv-remote-control-plan_PHASE_9.5_HANDOFF.md`. **Phase 10 done (2026-12-14):** the website side ships in this
batch's PR from `feat/tv-remote-control`. **Phase 11 started (2026-12-17):** checklist written (`docs/tv-display-physical-device-checklist.md` §H); the walk-through waits on Andrew at a TV. **Phase 11 done (2026-12-17, per Andrew: all store builds approved and live, checklist walked).** **Phase 13 done locally (2026-12-17)**, branch `feat/tv-remove-old-connect`, not pushed. **Next: Phase 12** (cost compare, due 2026-12-21). Handoffs:
`docs/tv-remote-control-plan_PHASE_11_HANDOFF.md`, `docs/tv-remote-control-plan_PHASE_13_HANDOFF.md`.

Builds on `docs/fire-tv-app-plan.md` (closed 2026-12-10). Read its **Standing rules** and decisions D5, D9, D10, D13,
D16, D21, D26, D40, D44 before any phase. Display rules: `docs/live-trivia-pregame-and-display-cleanup-plan.md` and
`docs/venue-display-hype-and-intro-stinger-plan.md` (Standing rules sections).

## Summary for Andrew

Today a TV running the Hightop Challenge TV app shows whatever the automatic rotation picks. Nobody at the bar can
change it except through the hidden ☰ button → Change venue. After this plan:

- **Press any button on the remote** (the middle button, ☰ or an arrow; the Amazon Fire TV phone app works as the same remote)
  and a menu slides up. **Change venue** is always on it, so a salesperson finds it without being told. Pick what this TV shows: **Auto** (today's rotation), **Live Trivia**, **Pick 'Em**, **Leaderboard**,
  **Prizes**, **Category Blitz** or **Snatchphrase**. Each TV remembers its own choice, so one TV in a row of sports
  TVs can stay on Pick 'Em all day.
- **Live Trivia is never missed.** A TV set to another screen gets a smooth pop-up 60 and 30 minutes before a
  scheduled Live Trivia game ("Press the middle button on your remote to show it now"). At 15 minutes before, it switches to the pre-game screen by
  itself, so players see "get the app and join" in time. After the game it goes back to the chosen screen.
- **Change venue from the same menu:** anyone scans the TV's QR with a phone (no sign-in). The TV then lists the
  Hightop Challenge venues within 100 m of the phone, picked with the remote. Usually that's only the bar you're
  standing in, so it goes straight to "Connect to <bar>?" (D22). Or type the 4-character display code.
- **Sales:** add the bar with `/admin` → Venues → **Add Venue** (its map pin is required there). It is listed at once,
  so the salesperson at the bar scans the QR and picks it with the remote (D24). The typed display code still works.
- **Cost:** no new scheduled jobs, no extra requests per TV.

- **Testing while it's built:** tweak screens in Chrome on the Mac with the keyboard as the remote (D14), or on a
  Fire TV with the phone app showing your Mac's latest code within seconds (D15). The Amazon Fire TV phone app
  can't control a Mac: it only finds Fire TV devices.

What you'll do: review mockups (Phase 2), and test on a real TV with the remote and the phone app (Phase 11). Store
releases of the TV app happen automatically (Phase 3).

## Decisions

| # | Decision | Source |
|---|---|---|
| D1 | **Each TV picks its own screen** with the remote or the Fire TV phone app. The choice is stored on that TV only (browser storage, plus the shell's copy). No partner-dashboard control for now. | Andrew, 2026-12-13 ("Remote only for now") |
| D2 | **Anyone with the remote** can change the screen and the venue. No PIN. | Andrew, 2026-12-13 |
| D3 | **New and updated TVs start on Auto**, which is today's rotation and precedence, unchanged. | Planner. Reason: nothing changes for a venue that never opens the menu. |
| D4 | **The switch at 15 minutes is replaced (2026-12-25) by [`tv-channels-plan.md`](tv-channels-plan.md) C2: a TV on any channel except Auto never changes by itself.** Was: **A TV set to a screen other than Auto or Live Trivia:** a Live Trivia reminder pops up at 60 and 30 minutes before a scheduled game (OK switches now). At 15 minutes before, the TV switches to the Live Trivia pre-game screen by itself, then shows the live game, then returns to the chosen screen after the final standings. | Andrew, 2026-12-13 ("Have the reminder pop up long before, and then 15 minutes before the game starts switch it automatically to the Live Trivia pre-game screen"). Why: players need time to get the app and join the lobby, so more of them are in when the game starts. The 60 / 30 times are the planner's; 60 matches the pre-game hour (fire-tv D13). |
| D5 | **Removed (2026-12-25) by [`tv-channels-plan.md`](tv-channels-plan.md) C4: no pop-ups on the TV.** Was: **Category Blitz and Snatchphrase on a set screen: pop-up only.** When someone starts a round or match, a TV set to another screen shows "Category Blitz is on" with "Press the middle button on your remote to show it" (D16). It never switches by itself. Auto keeps today's precedence. | Planner. Reason: these games start any time a player starts one; auto-switching would take over a TV the partner chose. Andrew can overrule. |
| D6 | **The menu is a website screen** (fire-tv D5), shown only inside the TV app (`isTvAppUserAgent` in `lib/tvApp.ts`), and only on a shell new enough to pass Back and ☰ to the page (D7). The Display URL in Silk is unchanged. | Planner. Reason: one menu for Fire OS and Vega, changed without a store review. |
| D7 | **The shells pass Back and ☰ to the page first.** Today Back on the display exits the app and ☰ opens a native dialog. New shells (Fire OS 1.1.0, Vega 1.1.0) ask the page first; a page that doesn't answer gets today's behaviour, so old and new site versions both work. | Planner. Reason: Back must close the menu, not quit the app. |
| D8 | ~~Change venue offers three ways, including venues this TV has used (up to 5)~~ **Replaced by D17.** Still holds: typing the display code (the TV shows the venue name to confirm) and the phone QR. **No venue-name search on the TV.** | Planner. Reason: typing names with a remote is slow, and a public TV listing every venue would expose the whole venue list. |
| D9 | **Replaced by D22–D24 (2026-12-14)** except: the radius is 100 m, the phone's location is used because a Fire TV can't know where it is, and the typed code covers a bar that isn't listed. Original: ~~**Sales nearby list lives on the phone.** A phone signed in to `/admin` that scans the TV's QR sees venues within **100 m** of the phone, including hidden ones (prospects), and connects one. The TV still gets a venue id only (fire-tv D9). A Fire TV can't know where it is, so the phone's location is used. If the bar isn't listed (indoor GPS can be 20–50 m off, or the venue's pin is off), the salesperson types the display code.~~ | Planner, from Andrew's "scan for nearby venues" idea; radius 100 m by Andrew, 2026-12-13 ("1km is much too large"). |
| D10 | **Precedence still lives only in `selectVenueScreenState`.** The TV's choice is one more input (`view`), never a second rule set in the client. | Planner. Reason: existing standing rule. |
| D11 | **Replaced (2027-01-01) by G6–G8 of [`tv-live-game-polish-plan.md`](tv-live-game-polish-plan.md): a channel with nothing on says so and stays put; only a channel whose read failed falls back to Auto.** Was: **A set screen with nothing to show falls back to Auto** until it has something (for example Live Trivia with no game scheduled). The screen is never blank. | Planner. Phase 1 mockups show it; Andrew can change it in Phase 2. |
| D12 | **Squares and Bracket are not in the menu** while they stay off every display (fire-tv D21 / R2b). | Planner, from fire-tv D21. |
| D13 | **Any button opens the menu** (OK, ☰, any arrow) when it's closed; Back still leaves the app from the display, as every Fire TV app does. **Change venue** is a fixed item on the menu, one move below the screen tiles. The menu hint ("Press any button for the menu", D16) still shows for 5 s after the display opens and after a venue change. Sales path: any button → Change venue → scan the QR → middle button on "Connect to <bar>?" (D22). (On the Crowd Sourced channel with two or more games, Left and Right flip between them instead, tv-channels C11; the other buttons still open the menu.) | Planner, from Andrew's question "Will my sales people know how to navigate to the change venue button?" (2026-12-13). Reason: people press whatever button they see first; the hint is gone by the time a salesperson walks up. |
| D14 | **Keyboard test mode in Chrome, development builds only.** `localhost:3000/tv/<venue>?tvtest=1` acts as a 1.1.0 TV app: arrows and Enter are the remote, Escape is Back, M is ☰. Off in production builds, so the website never shows the menu outside the TV app (D6). | Planner, from Andrew's request to test and tweak on the Mac (2026-12-13). Reason: the Fire TV phone app pairs only with Fire TV devices, so it can't drive the Mac; the keyboard sends the same key events the TV page receives. |
| D15 | **Real-remote dev loop:** a debug Fire OS build that loads the Mac's dev server (`-PtvStartUrl`, already in `native-tv/app/build.gradle.kts`), installed on a Fire TV over Wi-Fi with `adb`. The phone app or remote drives it and each saved change shows after a reload. Optional: mirror the Fire TV onto the Mac with `scrcpy` (free). | Planner, same request. Reason: the feel of the real remote and focus ring can only be judged on a Fire TV. |
| D16 | **Every prompt on the TV names the button in plain words and shows the remote's ring with the middle button lit.** Pop-ups: "Press the middle button / on your remote to show it now" (Live Trivia) or "… to show it" (Category Blitz, Snatchphrase). Menu hint: "Press any button for the menu". (The pop-ups are gone, tv-channels C4; the rest holds.) The word "OK" never appears on the TV. | Andrew, 2026-12-13 ("the current language is too vague and people who are not tech-savvy may not understand"). The Fire TV remote's middle button has no label; the Amazon Fire TV phone app has the same middle button. |
| D17 | **Change venue lists the venues near the phone, not venues the TV used before.** The TV keeps no list of past venues. The TV panel shows the QR ("Scan with your phone / to see the venues near you") and the typed code. *Where the list shows and who sees it: replaced by D22–D25 (2026-12-14); the rest of this row is history.* On the phone, for an admin session, the page asks for location as soon as it opens (no extra tap) and lists venues within 100 m, nearest first, each with Connect; "Not listed? Type the code on the TV." A partner session sees its own venues, as today. | Andrew, 2026-12-13 ("I'd prefer it to automatically just list the venues that are within range … the number of venues sales people will have visited will be massive"). A Fire TV has no GPS or location service, so the phone's location is used (D9). |

| D18 | **A TV set to Category Blitz or Snatchphrase with no round running shows a waiting screen** (frames 7A / 7B: the game's name, then 1 Get the app / 2 Sign in / 3 Tap <Game>, the step-1 QR the only QR). Not Auto. Live Trivia, Pick 'Em, Leaderboard and Prizes say when they have nothing on (see D11). | Andrew, 2026-12-13 (approved the mockups as drawn) |
| D19 | **Removed (2026-12-25) by [`tv-channels-plan.md`](tv-channels-plan.md) C4: no pop-ups on the TV.** Was: **Category Blitz / Snatchphrase pop-up: once per sitting**, not every round: no new pop-up for that game until nobody has played it for 15 minutes. Client state only. | Andrew, 2026-12-13 (approved the recommendation) |
| D20 | **Keep "Rotates" under Auto** on the menu tile. | Andrew, 2026-12-13 (approved as drawn) |
| D21 | **Removed (2026-12-25) by [`tv-channels-plan.md`](tv-channels-plan.md) C4: no pop-ups on the TV.** Was: **While a pop-up is up:** the middle button shows the game, Back dismisses the pop-up (the page answers `true`), arrows and ☰ open the menu. | Andrew, 2026-12-13 (approved as drawn) |
| D22 | **The nearby list is on the TV, for anyone who scans.** The QR page asks for the phone's location as it opens (signed in or not, no extra tap) and sends it; the server finds the venues within 100 m that players can see and hands them to the TV. The remote picks: **one venue** → "Connect to <name>?" (frame 3C, Connect / Cancel); **several** → a list, nearest first, max 10, then the same confirm; **none, or location refused** → "No venues found nearby" with the code boxes. The phone only says "Pick your venue on the TV." "Players can see" = `hidden` null or false, the filter in `lib/venues.ts`: in practice subscribed venues plus every venue added with `/admin` → Add Venue, subscribed or not (D24). | Andrew, 2026-12-14 ("allow anyone (admin or otherwise) to scan for nearby venues … then allow that person to select their venue using their Fire TV remote or the Fire TV app on their phone"; "usually this will result in the bar owner or sales person simply seeing the venue they are standing in") |
| D23 | **The phone grants nothing.** Its location only chooses which names the TV offers; the person with the remote confirms, as with a typed code (D2). No sign-in, no admin route, no new who-may-connect rule; the TV still gets a venue id only (fire-tv D9). A faked location can only offer venues a typed code already reaches. | Planner, 2026-12-14. Reason: drops the admin-only claim route the old Phase 8 needed, the plan's riskiest piece. |
| D24 | **A venue added with Add Venue is listed; hidden venues are not.** Checked in code 2026-12-14: `createAdminVenue` (`lib/admin.ts`) inserts with `hidden` at its `false` default, the Add Venue form requires a pin (`validateVenueForm`, `lib/adminVenueForm.ts`), and the auto re-hide never touches it (no `self_serve_created_at`, `shouldRehideVenue` in `lib/venueVisibility.ts`). So a prospect added by a salesperson is listed with no extra work. Still not listed: an unpaid self-serve signup, a lapsed venue the re-hide job hid, and anything an admin hid on purpose; for those, type the display code (shown in `/admin` → Venues). Do not add a subscription check: it would drop the prospects Andrew wants listed. | Andrew, 2026-12-14 ("add the venue using Add Venue … then see that venue when … we search for nearby venues"); replaces the earlier "prospects by typed code" |
| D25 | **One flow for everyone; the QR page asks no one to sign in.** The QR URL stays `/owner/display/connect?c=<code>` (`TV_CONNECT_PATH`, `lib/tvConnectShared.ts`). The page's sign-in and own-venue picker go. `POST /api/owner/tv-app/connect` and `claimTvPairing` stay, unused, for one release (a phone with the old page open still works), then are removed (Phase 13). The first-time Connect screen (`/tv-app`, which old shells' ☰ → Change venue also opens) uses the same list. | Planner, 2026-12-14; Andrew approved the rewrite. Reason: a partner usually sees only their own bar, so one press on the TV replaces a sign-in on the phone; it also keeps AZ1 (fire-tv D40) true by having no sign-in at all. |

## Phases, model and effort

| Phase | What | Who | Model / effort | Reason | Status |
|---|---|---|---|---|---|
| 1 | Mockups: menu (with Change venue always on it), screen picker, change-venue panel, reminder pop-up and its animation, "OK · Menu" hint, Category Blitz / Snatchphrase waiting screens | Agent | Sonnet 5.5 / high | UI design over several screens; motion matters | Done 2026-12-13 |
| 2 | Mockup review | Andrew | none | His call | Done 2026-12-13 (approved as drawn, D18–D21) |
| 3 | Native shells pass Back and ☰ to the page; `npm run fire-tv:dev` loop (D15); release Fire OS 1.1.0 and Vega 1.1.0 | Agent | Opus 5.5 / high | Two native shells, store releases, must stay compatible with the live site | Done 2026-12-13; both builds in Amazon review |
| 4 | Engine: `view` input, Live Trivia override at 15 min, `upcoming` field, state API `view` param, waiting screen (D18) | Agent | Opus 5.5 / high | Shared display engine and cache keys | Done 2026-12-13 |
| 5 | Menu overlay and screen picker on the TV display | Agent | Sonnet 5.5 / high | Well-specified UI, but remote focus is fiddly | Done 2026-12-13 |
| 6 | Reminder pop-ups and auto-switch | Agent | Sonnet 5.5 / high | UI and timing on top of Phase 4 | Done 2026-12-14 |
| 7 | Change venue in the menu: QR for the phone's nearby list (D17), typed code with confirm | Agent | Sonnet 5.5 / high | Reuses the connect flow; bridge sync matters | Done 2026-12-14 |
| 8 | Nearby list on the TV for anyone who scans the QR (D22–D25): the phone sends its location, the TV lists venues within 100 m, the remote picks. Includes the rework of built pieces: Phase 7's Change venue panel, the first-time Connect screen, the phone Connect page and the AZ1 contract test (kept in this phase so no commit leaves the QR flow half-changed) | Agent | Opus 5.5 / high | Public endpoint, a migration, the TV list on two screens, and the phone page loses its sign-in | Done 2026-12-14 (migration applied) |
| 9 | Code review of Phases 3–8 (`/code-review high`), findings become remedial phases 9.x | Agent | Opus 5.5 / high | One review per plan (fire-tv D39) | Done 2026-12-14 (5 findings → 9.1–9.5) |
| 9.1 | Venues whose display is off are never offered (nearby list, typed-code confirm) (F2) | Agent | Sonnet 5.5 / medium | Two well-specified read filters plus tests | Done 2026-12-14 |
| 9.2 | Phone page: a rate-limited scan says "Type your code on the TV."; Escape reaches keyboard test mode over the list (F3, F4) | Agent | Sonnet 5.5 / medium | Small UI fixes with component tests | Done 2026-12-14 |
| 9.3 | New `function` declarations become arrow functions (F5) | Agent | Haiku 5.5 / low | Mechanical style edit | Done (local) |
| 9.4 | A late page answer never adds a second action to the shell's own: shells pass a deadline, the page drops a late question, timeout 1 s (F1) | Agent | Opus 5.5 / high | Shared contract across the page and two native shells; a mistake traps or doubles the remote | Done 2026-12-14 (local commit; `docs/tv-remote-control-plan_PHASE_9.4_HANDOFF.md`) |
| 9.5 | Release Fire OS and Vega 1.1.1 with 9.4's shell change | Agent | Sonnet 5.5 / medium | Scripted store release; the code is proven in 9.4 | **Half done 2026-12-14:** Vega 1.1.1 b3 submitted; Fire OS 1.1.1 waits on Amazon approving vc5 (`_PHASE_9.5_HANDOFF.md`); doesn't block Phase 10 |
| 10 | Ship the website batch: push, one PR, CI, merge | Agent | Sonnet 5.5 / medium | Mechanical, but watch CI | Done 2026-12-14 |
| 11 | Real-TV check with the remote and the Fire TV phone app | Andrew + agent | Sonnet 5.5 / medium | Checklist run, small fixes | Ready on Vega; Fire OS waits on store approval of 1.1.0 |
| 12 | Cost compare one week after Phase 10 | Agent | Haiku 5.5 / low | Read counters, compare, report | Due 2026-12-21 |
| 13 | Remove the old phone connect path that Phase 8 leaves unused (D25) | Agent | Sonnet 5.5 / medium | Deleting a route, a function and their tests; no data or migration | Ready from 2026-12-15 |

**Batches (CLAUDE.md "Batch pushes"):** Phase 3 ships on its own (a store build loads the live site; its hooks are
no-ops until Phase 10 lands). Phases 4–9.x are one website batch, pushed once in Phase 10. Each phase commits
locally on `feat/tv-remote-control` with `npm run test`, `npm run lint` and `npx tsc --noEmit` green.

## Cost estimate

- **Requests per TV: unchanged.** The display already polls `/api/venue-screen/state` (idle every 20 s,
  `lib/venueScreenTiming.ts`). The choice rides on that request as `&view=…`; reminders read the new `upcoming`
  field of the same response. Zero new requests, no cron, no realtime channel.
- **Cache:** idle answers are shared-cached 15 s per URL. `view` splits that cache by up to 7 values per venue. With
  1–3 TVs per venue the hit rate barely moves, so at most a few extra origin reads per venue per minute, and only
  when TVs at one venue use different screens. Phase 4 records the baseline with the existing counter
  (`countVenueScreenStateRequest`), adding `view` as a dimension; Phase 12 compares.
- **Change venue:** a typed code costs one rate-limited lookup, as today, plus the venue name in the same response.
- **Nearby list (D22):** per QR scan, one bounded venue read (a latitude/longitude box around the phone) and one
  pairing-row update. The TV's existing 3 s status poll carries the list (the same row read, one more column), so no
  new requests per TV. A few scans a day; rate-limited per IP and capped per pairing.
- **Store releases:** free (Amazon).

## Phase details (for the agents)

Each phase ends with a handoff note `docs/tv-remote-control-plan_PHASE_<N>_HANDOFF.md` (global CLAUDE.md format) and
updates the Status line above.

### Key files

- Display client: `components/venue-screen/VenueScreenClient.tsx` (polls state, renders modes). Route:
  `app/venue/[venueId]/screen/page.tsx`.
- Engine: `lib/venueScreen.ts` (`VenueScreenState`, `selectVenueScreenState` at ~line 541, `getVenueScreenState`);
  API `app/api/venue-screen/state/route.ts` (cache headers by mode).
- Timing: `lib/venueScreenTiming.ts` (`LIVE_TRIVIA_PREGAME_LEAD_MS`, poll intervals, `IDLE_MOMENT_MS`).
- TV app: `lib/tvApp.ts` (UA token and version, `rememberTvVenueId`, `forgetTvVenueId`, bridge `setVenueId`),
  `components/venue-screen/TvConnectScreen.tsx` (remote focus patterns to copy), `TvDemo.tsx`.
- Shells: Fire OS `native-tv/app/src/main/java/com/hightopchallenge/tv/MainActivity.kt` (`dispatchKeyEvent`,
  `showMenu`, `handleBack`), `TvPolicy.kt` (`backActionFor`: anything outside `/tv-app/` exits), `TvBridge.kt`.
  Vega `native-tv-vega/src/App.tsx` (`useTVEventHandler`, back handler), `policy.ts`, `config.ts` (`BUILD_NUMBER`).
- Connect: `lib/tvConnect.ts` (`claimTvPairing` checks `ownerVenueIds`), `app/api/owner/tv-app/connect/route.ts`,
  phone page `app/owner/display/connect/page.tsx`, `app/api/tv-app/display-code/route.ts`,
  `lib/displayCodeLookup.ts`. TV side of the QR: `components/venue-screen/useTvPairing.ts` (the only poll),
  `TvChangeVenue.tsx` (panel), `app/api/tv-app/pairings/status/route.ts`. Nearby (Phase 8, as built): `lib/tvNearby.ts`
  (`recordTvPairingNearby`, `findTvNearbyVenues`), `app/api/tv-app/pairings/nearby/route.ts`,
  `components/venue-screen/TvNearbyPicker.tsx` (`useTvVenuePicker`, list and confirm views); table `tv_device_pairings`
  (`supabase/migrations/20261122114719_tv_device_pairings.sql`, plus `20261214133740_tv_pairing_nearby.sql`).

### Phase 1 — Mockups (Sonnet 5.5 / high)

One HTML file, `docs/tv-remote-control-plan_PHASE_1_MOCKUPS.src.html`, 1920×1080 frames, built from
`lib/venueScreenBrand.ts` tokens and the look of `docs/fire-tv-app-plan_PHASE_1_MOCKUPS.src.html`. Frames:

1. Display with the "OK · Menu" hint (shown 5 s after the display opens and after a venue change; nothing else).
2. Menu open: a row of screen tiles (Auto, Live Trivia, Pick 'Em, Leaderboard, Prizes, Category Blitz,
   Snatchphrase), the current one marked, focus ring on one; below them **Change venue** and **Reload**. Venue name
   small at the top. Minimal copy (CLAUDE.md). Change venue must read as a clear button a first-timer finds (D13).
3. Change venue panel: recent venues (up to 5) as buttons, then "Option 1 · Scan with your phone" / "Option 2 · Type
   your display code" as on the Connect screen (fire-tv D10), and the typed-code confirm ("Connect to <venue>?").
4. Live Trivia reminder pop-up at 60 / 30 minutes: "Live Trivia · 8:00 PM", countdown, "OK · Show now". Describe the
   animation (slide and glow in, about 600 ms, stay 20 s, slide out; a small corner chip stays until the switch) and
   draw its key frames.
5. The 15-minute auto-switch moment (a short transition into the existing pre-game screen).
6. Category Blitz / Snatchphrase "on now" pop-up (D5).
7. Category Blitz and Snatchphrase set as the TV's screen with no round running: a waiting screen with the game's
   name and "Get the app" QR (fire-tv D16), or Auto fallback (D11); draw both and recommend one.

No text under the 12 px floor scaled to TV; "Hightop Challenge" in full; never "Firestick". Hand to Andrew with a
short list of choices to make.

### Phase 2 — Mockup review (Andrew)

Andrew picks, edits or cuts. The agent records his answers as decisions D13+ and updates later phases.

### Phase 3 — Native shells pass Back and ☰ to the page (Opus 5.5 / high)

Goal (D7): the page gets the first say on Back and ☰. Out of scope: any screen design.

1. **Page contract** (write it in `lib/tvApp.ts` as the only reader, plus a contract test): the page may define
   `window.HightopTvRemote = { back(): boolean, menu(): boolean }`. `true` = handled.
2. **Fire OS** (`MainActivity.kt`): on Back / ☰ key-up, `evaluateJavascript("window.HightopTvRemote?.back?.() === true")`
   (and `menu`). If the result is `"true"`, stop; otherwise run today's `handleBack()` / `showMenu()`. Offline
   overlay and renderer-gone paths keep today's behaviour without asking the page. Add a 300 ms timeout fallback so a
   hung page can't trap the remote. Unit-test the decision in `TvPolicy.kt` / `TvPolicyTest.kt`.
3. **Vega** (`App.tsx`): the same through `injectJavaScript` plus the existing bridge message channel (check
   `bridge.ts` for how the page talks back). Same fallback.
4. Raise versions: Fire OS `versionName "1.1.0"`, `versionCode 5`; Vega `package.json` 1.1.0 and the next
   `BUILD_NUMBER`. The UA token carries the version; Phase 5 shows the web menu only when it's ≥ 1.1.0
   (`readTvAppVersion` style helper in `lib/tvApp.ts`).
5. Test against the live site (no hooks yet → today's behaviour) and against a local page that defines the hooks.
6. **Dev loop (D15):** add `npm run fire-tv:dev [<fire-tv-ip>]`. *As built:* `adb reverse tcp:3000 tcp:3000` and
   `-PtvStartUrl=http://localhost:3000/tv-app` instead of the Mac's Wi-Fi address (debug builds allow plain http only to
   localhost / 127.0.0.1 / 10.0.2.2; no `next.config` change needed). See `native-tv/README.md`.
   *Planned:* finds the Mac's Wi-Fi address, builds the debug
   APK with `-PtvStartUrl=http://<mac-ip>:3000/tv-app`, `adb connect <fire-tv-ip>:5555`, installs it. `adb` is in
   `~/Library/Android/sdk/platform-tools/` (not on PATH). Andrew turns on Fire TV Settings → My Fire TV → Developer
   options → ADB debugging once. Check whether `next.config` needs the Mac's address in `allowedDevOrigins` for the
   dev server to answer the TV; don't change `proxy.ts`. Write a short how-to (including optional `brew install
   scrcpy` to mirror the TV on the Mac) in the Phase 3 handoff and in `native-tv/README.md` if it exists. The debug
   build never goes to a store. Vega: its Virtual Device on the Mac is enough; no phone-app loop.
7. Release per CLAUDE.md "Native app releases": `npm run fire-tv:release`; the Vega release script and runbook named
   in `docs/fire-tv-app-plan.md` Phase 14.1. Record versions submitted in the handoff.

### Phase 4 — Engine (Opus 5.5 / high)

1. `VenueScreenSelectionInput` gains `view: TvView` where
   `TvView = "auto" | "live-trivia" | "pickem" | "leaderboard" | "prizes" | "category-blitz" | "snatchphrase"`
   (one exported list, also used by the menu). Parse it in the state route (unknown → `"auto"`).
2. `auto` = today's output, byte for byte (pin with a test over the existing fixtures).
3. (Replaced 2026-12-25 by `docs/tv-channels-plan.md` Phase 3.) Any other view: Live Trivia active (incl. final standings) wins; pre-game wins only in the last 15 minutes
   (D4), not the 60-minute window; otherwise the chosen view. `live-trivia` view keeps today's 60-minute pre-game.
   Pick 'Em / Leaderboard / Prizes return `mode: "idle"` with a `heldSlide` the client holds instead of rotating.
   Category Blitz / Snatchphrase return their live mode when live; otherwise a waiting mode for that game (D18), never
   Auto. Live Trivia, Pick 'Em, Leaderboard and Prizes with nothing to show fall back to Auto (D11).
4. Every response gains `upcoming: { liveTrivia: { startsAt, title } | null; categoryBlitzLive: boolean;
   snatchphraseLive: boolean }`, built from reads `getVenueScreenState` already does. No new reads.
5. Cache headers stay keyed by mode; `view` is in the URL so shared caching stays correct. Add `view` to the usage
   counter and record a 24 h baseline in the handoff.
6. Tests: precedence table per view, the 15-minute edge, return to the view after final standings, `upcoming` on
   every mode, unknown `view`.

*As built (2026-12-13):* `lib/tvView.ts` (`TV_VIEWS`, `parseTvView`); new mode `waiting` (`waiting.game`) drawn by
`components/venue-screen/TvGameWaiting.tsx` (the pre-game's three steps, now `TvJoinSteps`); `idle.heldSlide` set only
on a picked screen; `upcoming.liveTrivia` also carries `gameId` (Phase 6 keys reminders on it). `upcoming` is optional
on the type (demo and test fixtures omit it) but always set by the engine. The Live Trivia screen with no game ahead
falls back to Auto; a game switched off (Category Blitz D44, Snatchphrase flag) falls back to Auto. Idle and waiting
polls also wake at the 15-minute edge. `?mode=category-blitz-waiting` / `snatchphrase-waiting` fixtures. Auto is pinned
by `tests/fixtures/venue-screen/auto-golden.json`. Baseline in the Phase 4 handoff.

### Phase 5 — Menu overlay and screen picker (Sonnet 5.5 / high)

1. In `VenueScreenClient`, only when the TV app shell is ≥ 1.1.0 (D6): register `window.HightopTvRemote`. OK
   (Enter), ☰ or any arrow opens the menu (D13); Back or ☰ closes it; arrows move focus; OK picks. Focus ring and border rules as
   `TvConnectScreen`. The menu closes itself after 20 s untouched.
2. The choice saves to localStorage through new helpers in `lib/tvApp.ts` (`readTvView` / `rememberTvView`) and is
   sent as `&view=` on every poll; changing it polls at once.
3. Hold `heldSlide` instead of rotating the carousel; the ticker and corner QR follow fire-tv D15 / D16 as for that
   slide. The waiting screen (D18) already renders (Phase 4); the client only sends `&view=`.
4. The "Press any button for the menu" hint with the remote-ring icon (Phase 1 frame 1, D16). No stinger replay on a menu action (display-hype standing rules).
5. Reload in the menu reloads the page; Change venue opens Phase 7's panel (until then, today's `?change=1` route).
6. Keyboard test mode (D14): `?tvtest=1` honoured only when `process.env.NODE_ENV !== "production"`; it fakes a
   1.1.0 shell for the menu check and maps Escape → `HightopTvRemote.back()`, M → `menu()`. Read only through
   `lib/tvApp.ts`.
7. Tests: keyboard-driven component tests for open (each key), move, pick, Back, timeout; old shell (< 1.1.0) and
   Silk show no menu; `?tvtest=1` does nothing in a production build.

*As built (2026-12-13):* `components/venue-screen/useTvMenu.ts` (keys, hooks, focus, 20 s, hint),
`TvMenu.tsx` (sheet and hint), `TvRemoteRing.tsx` (the D16 icon, for Phase 6). The choice is in localStorage
`tp_tv_view` only: shells 1.1.0 have no bridge method for it (D1's "shell's copy" isn't there). A TV app with the menu
sends `view=` on every poll, `auto` included; browsers and older shells send none. The first answer after a pick never
plays the "We're live" takeover. A held slide keeps the ticker and corner QR, no dots. Test at
`localhost:3000/venue/<venue id>/screen?tvtest=1` (`/tv/<code>` keeps the flag in development, but its redirect follows
the configured site URL).

### Phase 6 — Reminders and auto-switch (Sonnet 5.5 / high)

1. From `upcoming.liveTrivia`, on a TV whose view isn't `auto` or `live-trivia`: pop-up at 60 and 30 minutes before
   (D4), the middle button (Enter) switches the view to `live-trivia` for this game only (returns after final standings). Corner chip
   until the 15-minute switch. Phase 4 makes the switch itself; the client only animates it.
2. Category Blitz / Snatchphrase pop-ups from `upcoming` flags (D5), once per sitting (D19): after one shows, no new
   pop-up for that game until its flag has been false for 15 minutes (client state, no requests). While any pop-up is
   up: middle button shows the game, Back dismisses (`back()` returns `true`), arrows and ☰ open the menu (D21).
3. Animations through `useFx` / `useFxMoment` keys only, keyed so a poll tick never replays one (display-hype rules).
4. Tests with fake timers for 60 / 30 / 15-minute edges, dismiss, and a missed poll around an edge.

*Removed 2026-12-25 (`docs/tv-channels-plan.md` Phase 4); history below.*

*As built (2026-12-14):* all the timing rules are one pure reducer, `lib/tvReminders.ts`, timed from the TV's clock
against `upcoming.liveTrivia.startsAt` (no new requests). `useTvReminders.ts` holds its memory; `TvReminders.tsx` draws
the pop-up, chip and title card; `useTvMenu` still owns every remote press (D21). Planner calls within D4 / D5 / D19:
"Show now" is never saved (Live Trivia: that game, through final standings; a game: that sitting, until 15 minutes
quiet); a menu pick ends it. A TV switched on late gets the one reminder that's due. Game pop-ups never cover a Live
Trivia pre-game or game; one pop-up at a time, Live Trivia first. A TV that has shown a game counts it as seen. The
title card plays only when a set screen actually switches, not on a page that opens on the pre-game.

### Phase 7 — Change venue in the menu (Sonnet 5.5 / high)

1. No recent-venues list (D17). The panel: QR ("Scan with your phone / to see the venues near you", the existing
   Connect pairing, so the phone's Connect switches this TV) and the typed code. Frame 3A.
2. Typed code: extend `POST /api/tv-app/display-code` to also answer the venue's display name (already public on
   the display). Show "Connect to <name>?" before switching.
3. Switching to the venue the phone or code picked uses `rememberTvVenueId` (which also updates the shell's copy).
4. The native ☰ dialog's Change venue stays for old shells only.
5. Tests: QR pairing switches the TV, confirm step, the code API's new field, bridge sync.

*As built (2026-12-14):* `components/venue-screen/TvChangeVenue.tsx` is a full-screen panel on the display (frames 3A,
3C), not the `/tv-app?change=1` route: the TV keeps its venue until a new one is confirmed, so Back loses nothing. The
QR's create-and-poll loop moved out of `TvConnectScreen` into `useTvPairing.ts` (shared, unchanged behaviour and cost).
A phone scan switches at once (the phone is the confirm); a typed code asks "Connect to <name>?" (Connect / Cancel).
Back: confirm → the code; the panel → the menu on Change venue. ☰ closes everything. An expired code closes the panel
(no renew); a failed one retries on the middle button; 10 minutes without a press closes it. Pop-ups wait while it's up.
`POST /api/tv-app/display-code` answers `venueName` (`findVenueByDisplayCode`: `display_name`, else `name`); `/tv/<code>`
still reads `id` only. The picked screen (`tp_tv_view`) is kept across a venue change. The first-time Connect screen
(`/tv-app`) is unchanged: its typed code still connects without a confirm. Keyboard test mode ignores M typed in a field.
*Phase 8 changes one thing here (D22):* a phone scan no longer switches the TV at once; it sends a nearby list and the
remote confirms.

### Phase 8 — Nearby venues on the TV, for anyone who scans (Opus 5.5 / high)

Rewritten 2026-12-14 (D22–D25). Replaces the admin-only phone list; mockup frame 3B (phone list) is dropped, and the
one-venue case reuses frame 3C. Out of scope: anything admin-only, hidden venues, a venue search, shell changes.

1. **Migration** (`supabase migration new tv_pairing_nearby`): add `nearby jsonb null` and `nearby_at timestamptz
   null` to `public.tv_device_pairings`. No new table, so no new grants (the table is service_role only, RLS forced).
   Apply per CLAUDE.md §Database changes (the dry run lists only this migration). Undo: drop the two columns.
2. **Server** (server-only, e.g. `lib/tvNearby.ts`): `recordTvPairingNearby(pairCode, latitude, longitude, nowMs)`.
   The pairing must exist and be unexpired and unclaimed; latitude/longitude must be finite and in range. One bounded
   read of `venues` inside a latitude/longitude box of about 100 m (`id, name, display_name, latitude, longitude`;
   `hidden` null or false, as `lib/venues.ts`; venues with no pin skipped), then the exact distance ≤ 100 m (reuse
   the helper in `lib/venueClaim.ts` / `lib/nearbyVenue.ts`), nearest first, max 10. Write `[{ id, name }]` (name =
   trimmed `display_name`, else `name`, as `findVenueByDisplayCode`) and `nearby_at`. A later scan overwrites.
3. **API:** new `POST /api/tv-app/pairings/nearby` `{ code, latitude, longitude }`. Public, `no-store`,
   rate-limited per IP (reuse the display-code route's limiter) and capped per pairing (about 5 scans). Answers
   `{ ok: true, count }` (no names, ids or coordinates go back to the phone) or `{ ok: false, error }`.
4. **Status:** `readTvPairingStatus` also selects `nearby`; `/api/tv-app/pairings/status` answers
   `nearby: { venueId, name }[] | null` while unclaimed (types in `lib/tvConnectShared.ts`). No extra read.
5. **Phone page** `app/owner/display/connect/page.tsx` (URL unchanged): no sign-in and no venue picker. On open it
   asks for location, posts it, then shows "Pick your venue on the TV." Location refused or unavailable: "Type your
   code on the TV." Expired code: "Scan the TV again." Nothing offers signup, pricing, billing or a home link (AZ1,
   fire-tv D40). Minimal copy.
6. **TV:** `useTvPairing` also returns `nearby` (a new scan replaces it). One shared component (e.g.
   `TvNearbyPicker.tsx`): one venue → the confirm; several → the list, then the confirm; empty → "No venues found
   nearby" by the code boxes. Used in `TvChangeVenue.tsx` (presses still come from `useTvMenu` through
   `TvChangeVenueControls`; Back from the list or confirm returns to the QR and code) and in `TvConnectScreen.tsx`
   (its own key handling; old 1.0.x shells reach it through ☰ → Change venue). Connecting uses `rememberTvVenueId`,
   as in Phase 7. Prompts per D16 (never "OK"). Phase 7's expiry and 10-minute idle rules stay; any press resets idle.
   Check the first-time screen's "Option 1 · Scan with your phone" sub-line still reads true (fire-tv D10 labels stay).
7. **Leave in place, unused:** `POST /api/owner/tv-app/connect` and `claimTvPairing` (D25). Phase 13 removes them
   after Phase 10; say so in the handoff.
8. **Tests:** 90 m listed, 110 m not; a venue shaped like an Add Venue insert (`hidden` false, pin set, no billing row, no `self_serve_created_at`) is listed (D24); a hidden venue never listed; a venue with no pin skipped; max 10, nearest
   first; expired, claimed or unknown code refused; bad coordinates refused; the per-pairing cap; a re-scan
   overwrites; status carries `nearby`; the phone page works signed out with no sign-in, signup, pricing, billing or
   home link (rewrite the Connect-page part of `tests/tv-connect-signin-only-contract.test.ts`; its login-page TV-mode
   tests can stay); location refused; on the TV, one venue → confirm, several → list → confirm, none → message, and
   Back from each, in both `TvChangeVenue` and `TvConnectScreen`. `tests/tv-app-contract.test.ts` still finds the
   poll only in `useTvPairing`; `tests/supabase-migration-grants-contract.test.ts` passes.

*As built (2026-12-14):* the migration also adds `nearby_scans smallint` (the per-code cap needs a counter: 5 scans,
`TV_NEARBY_SCANS_MAX`, taken by a conditional update so two racing scans can't share the last slot). The phone with no
location still posts `{ code }`, which writes an empty list so the TV can say "No venues found nearby" (D22); bad or
half coordinates are a 400. Its own rate-limit bucket, `tvPairNearby` (30 an hour per IP), so a bar's guests scanning
don't use up the TV's typed-code budget. The box is 10% wider than 100 m (the distance helper's Earth is smaller than
the box's degree), then exact distance; `claimableDistanceMeters` wasn't reusable (it is fixed at the signup's 150 m),
so it reuses `calculateDistanceMeters` and `isPlaceholderVenueRow`. Status answers `nearby: { at, venues }` (`at` =
`nearby_at`, so a re-scan with the same list still shows again). The phone says "Pick your venue on the TV." only when
something was found, else "Type your code on the TV."; expired: "Scan the TV again."; a failure offers Try again. On
the TV, the list is one column up to 5, two columns of 5 beyond (arrows: up/down one, left/right five). The panel's
typed-code confirm now uses the same picker. The Connect screen registers `HightopTvRemote` for Back (☰ stays the
shell's) and takes every press while the list or confirm is up; on 1.0.x shells Back there still leaves the app. Phase
7's expiry rule stays: a code running out closes the panel, list and all.

### Phase 9 — Code review (Opus 5.5 / high)

`/code-review high` over Phases 3–8. Findings become phases 9.1, 9.2… in this plan (CLAUDE.md "Code review findings
become remedial phases"), awaiting Andrew's OK.

**Done 2026-12-14** (Opus 5.5 / high) over `main...feat/tv-remote-control` at `48e58923`. Every finding below was
checked against the code by hand. **Nothing is live** (the website side ships in Phase 10; the 1.1.0 shells are in
Amazon review), so none is a live hole. The new public endpoint was also read by hand, as the Phase 8 handoff asked:
the phone learns only a count, the per-code scan cap's conditional update holds under a race, and the TV's status read
carries ids and names only. Nothing to add there. Handoff: `docs/tv-remote-control-plan_PHASE_9_HANDOFF.md`.

#### Phase 9 findings

| # | Finding | file:line | Introduced / pre-existing / nit | Severity | Failure scenario | Fix | Phase |
|---|---|---|---|---|---|---|---|
| F1 | One remote press can do two things. When the page answers after the shell's 300 ms timeout, the shell has already run its own action, and the page's hook still runs when the queued script finally executes (both shells ignore the late answer, but can't undo what the hook did) | `native-tv/app/src/main/java/com/hightopchallenge/tv/MainActivity.kt:321-337`; `native-tv-vega/src/App.tsx:183-193`; `native-tv/app/src/main/java/com/hightopchallenge/tv/TvPolicy.kt:141,146`; `lib/tvApp.ts:111,142` | Introduced (Phase 3; the Phase 3 handoff's emulator test "page busy 2 s" shows the shell acting, not the page also acting later) | Medium | A Fire TV Stick Lite, menu open, the main thread busy past 300 ms (a carousel transition, a poll landing). Back: the timeout runs `handleBack()` and the app exits; the page closes its menu too, unseen. ☰: the page's menu opens and the native Change venue / Reload dialog opens over it. | Shells pass a deadline into the hook; the page's `registerTvRemote` wrapper answers `false` without running the hook once it is near or past the deadline; the timeout rises to 1 s so a merely slow page still wins. Details below. | 9.4, 9.5 |
| F2 | The nearby list (and the typed-code confirm) can offer a venue whose display is switched off. Connecting saves that id on the TV, the display page 404s, and every launch reopens the 404 | `lib/tvNearby.ts:80-83` (`findTvNearbyVenues` filters `hidden` only); `lib/displayCodeLookup.ts:28-38` (`findVenueByDisplayCode`); the 404 comes from `lib/venueScreen.ts:921` (`screen_enabled = false` → `null` → `notFound()` in `app/venue/[venueId]/screen/page.tsx:20`) | Introduced (nearby, Phase 8); pre-existing for the typed code on the first-time Connect screen, widened to the Change venue panel in Phase 7 | Medium; latent (production 2026-12-14: 0 of 13 venues have `screen_enabled = false`) | A partner turns their display off. A phone at a nearby TV scans; the TV lists that venue; the remote confirms; `rememberTvVenueId` stores it; `/venue/<id>/screen` is a 404 on this and every later launch until someone presses ☰ → Change venue (the shell's native menu: the 404 page has no web menu). | Select `screen_enabled` in both reads and skip a row where it is `false` (null counts as on, as `getVenueScreenBranding` in `lib/venueScreen.ts` does). | 9.1 |
| F3 | A rate-limited scan shows "Something went wrong." with a Try again that can't succeed for up to an hour | `app/owner/display/connect/page.tsx:62-65`; limit `lib/rateLimit.ts:172` (`tvPairNearby`, 30 an hour per IP) | Nit (introduced, Phase 8) | Low | A busy bar on one Wi-Fi address: the 31st scan in an hour gets 429 `rate_limited`; the page shows the generic error; every Try again is another 429 (and another limiter row). | Map `rate_limited` to the `"type"` outcome ("Type your code on the TV."), no Try again. Leave `unavailable` (503) on the error with Try again. | 9.2 |
| F4 | In keyboard test mode, Escape doesn't step out of the nearby list or confirm on the first-time Connect screen | `components/venue-screen/TvConnectScreen.tsx:228-237` (capture-phase listener stops every key the picker takes); `components/venue-screen/TvNearbyPicker.tsx:66-90` (`key()` returns `true` for any key while a pick shows); `lib/tvApp.ts` `installTvTestKeys` (bubble-phase window listener) | Nit (introduced, Phase 8; development only: a real 1.1.0 shell sends Back through the hook, not a key event) | Low | `localhost:3000/tv-app?tvtest=1`, a scan shows the list, Escape: the capture listener stops it, so `installTvTestKeys` never calls `back()`; the list can't be left with the keyboard. | In `TvConnectScreen`'s capture listener, return early for `Escape` before asking the picker, so it reaches `installTvTestKeys`. | 9.2 |
| F5 | New code uses `function` declarations; CLAUDE.md asks for arrow functions | `lib/venueScreen.ts:598,643,778`; `components/venue-screen/TvLiveTriviaPregame.tsx:65`; `components/venue-screen/TvGameWaiting.tsx:27` | Nit | Low | Style rule only. (`lib/venueScreen.ts` and `TvLiveTriviaPregame.tsx` already use `function` elsewhere; convert only these five, which this branch added.) | Rewrite as `const … = (…) => …` / `export const … = (…) => …`. | 9.3 |

#### Phase 9 remedial phase details

All on branch `feat/tv-remote-control` in the main checkout (`/Users/andrewserulneck/Documents/Trivia-Predictions`).
Commit locally after each phase; **don't push** (one PR in Phase 10). No migration in any of them. Proof for every
phase: `npm run test`, `npm run lint`, `npx tsc --noEmit` (not at the same time as a build), plus what's named below.
Leave `docs/crowd-sourced-tv-display-plan.md` (untracked, another plan) alone. Each phase writes its handoff
`docs/tv-remote-control-plan_PHASE_9.<n>_HANDOFF.md` and updates the Status line and its phase-table row.

##### 9.1 — Venues whose display is off are never offered (Sonnet 5.5 / medium) (F2)

1. **Tests first, see them fail.** `tests/lib.tvNearby.test.ts`: a venue 50 m away, `hidden` false, pin set,
   `screen_enabled: false` is **not** listed; the same with `screen_enabled: null` **is** listed (null = on). Add the
   column to the test's venue fixtures. For the typed code: in the tests that cover `findVenueByDisplayCode` (`tests/api.tv-display-code.test.ts`,
   `tests/api.tv-app.test.ts`), a code whose venue has `screen_enabled: false` gets the same answer as an unknown
   code.
2. `lib/tvNearby.ts` `findTvNearbyVenues`: add `screen_enabled` to the `select` and to `VenueRow`; in the loop,
   `if (row.screen_enabled === false) continue;`. Filter in JS, not with a second `.or(...)`: the box read is tiny (10
   pinned visible venues today) and a JS check keeps the one existing `.or` unambiguous. Update the header comment
   ("venues players can see whose display is on").
3. `lib/displayCodeLookup.ts` `findVenueByDisplayCode`: select `screen_enabled`; return `null` when it is `false`.
   Update its doc comment. **Leave `findVenueIdByDisplayCode` (the `/tv/<code>` short link) as it is:** it redirects
   to the display, which 404s either way, and changing it changes nothing for anyone.
4. Plan Standing rules: change "never a hidden venue" to "never a hidden venue or one whose display is off".

##### 9.2 — Phone page rate limit; Escape in keyboard test mode (Sonnet 5.5 / medium) (F3, F4)

1. **F3, test first:** in `tests/tv-connect-signin-only-contract.test.ts` (the Connect-page part), a `429` answer
   `{ ok: false, code: "rate_limited", error: "Try again in a minute." }` shows "Type your code on the TV." and **no**
   `tv-connect-retry` button. See it fail (today it shows "Something went wrong." and Try again). Then in
   `app/owner/display/connect/page.tsx`, treat `json?.code === "rate_limited"` like `too_many` (→ `"type"`). Keep
   `unavailable` on `"error"` with Try again. No new copy.
2. **F4, test first:** in `tests/components.tvConnectScreen.test.ts`, with a nearby list showing, add a bubble-phase
   `window` keydown listener in the test and dispatch `Escape`: the listener must receive it (today the capture
   listener stops it). Then in `components/venue-screen/TvConnectScreen.tsx`'s capture `onKeyDown` (the effect under
   "While the list or confirm is up…"), add `if (event.key === "Escape") return;` first. Don't change
   `useTvVenuePicker.key()`: the Change venue panel calls it through `useTvMenu`, and returning `false` there would
   change what the menu does with other keys. If cheap, also check by hand at `localhost:3000/tv-app?tvtest=1` in a
   scratchpad clone (CLAUDE.md §Manual testing; never Andrew's :3000 server for writes).

##### 9.3 — Arrow functions (Haiku 5.5 / low) (F5)

Convert exactly these five: `venueScreenWillBeIdle`, `selectScreen`, `selectAutoScreen` (`lib/venueScreen.ts`),
`TvJoinSteps` (`components/venue-screen/TvLiveTriviaPregame.tsx`), `TvGameWaiting`
(`components/venue-screen/TvGameWaiting.tsx`) to `const` / `export const` arrow functions with the same names and
types. A `const` isn't hoisted: if any of them is called at module load before its definition, move the definition up
rather than leave a `function`. Nothing else changes; the Auto golden fixture (`tests/fixtures/venue-screen/
auto-golden.json`) must still pass byte for byte. No new test (a style change); the existing suite is the proof.

##### 9.4 — A late page answer never adds a second action (Opus 5.5 / high) (F1)

Goal: for one press, either the page acts or the shell does, never both. The page can't tell today when it is asked
too late, because the shells call `back()` / `menu()` with no arguments. Code for both sides lands in this one commit
(the contract test pins the shells' and the page's timeout to the same number). The page part ships with Phase 10;
the shells ship in 9.5. Old and new mix safely: a 1.1.0 shell calls with no deadline (the page acts as today), and an
old page ignores the new argument.

1. **Contract** (`lib/tvApp.ts`, the only reader): the shells call `HightopTvRemote.back(deadlineMs)` /
   `.menu(deadlineMs)`, where `deadlineMs` is the device's epoch milliseconds at which the shell stops waiting
   (`now + TV_REMOTE_ANSWER_TIMEOUT_MS`). New constant `TV_REMOTE_ANSWER_MARGIN_MS = 200`. `registerTvRemote`'s
   installed wrappers take `(deadline?: unknown)`; when `deadline` is a finite number and
   `Date.now() > deadline - TV_REMOTE_ANSWER_MARGIN_MS`, return `false` **without calling the hook**. The margin
   covers the answer's trip back: a page that acts just before the deadline could still lose to the shell's timer.
   No deadline (1.1.0 shells, keyboard test mode) → exactly today's behaviour. Update the section comment and the
   `TvRemoteHooks` doc.
2. **Timeout to 1 s:** `TV_REMOTE_ANSWER_TIMEOUT_MS = 1000` (`lib/tvApp.ts`), `REMOTE_ANSWER_TIMEOUT_MS = 1000L`
   (`native-tv/.../TvPolicy.kt:141`), `REMOTE_ANSWER_TIMEOUT_MS = 1000` (`native-tv-vega/src/policy.ts:72`). Why: the
   wait happens only when the page is slow (a page with no hooks answers `false` at once), and a slow page should
   still get its say; 1 s is still short enough that a hung page doesn't feel like a dead remote.
3. **Fire OS:** `remoteAskScript(button, deadlineMs: Long)` calls `r.${button.hook}(${deadlineMs})`;
   `MainActivity.remotePressed` passes `System.currentTimeMillis() + REMOTE_ANSWER_TIMEOUT_MS`. Update
   `TvPolicyTest.kt` (the script carries the deadline as a plain number).
4. **Vega:** `askRemoteScript(button, id, deadlineMs)` passes it to the bridge's `askRemote(button, id, deadline)`
   (`native-tv-vega/src/bridge.ts:34`), which calls the hook with it; `askPage` (`App.tsx:183`) passes
   `Date.now() + REMOTE_ANSWER_TIMEOUT_MS`. Coerce the deadline to an integer in the script (as `id` is).
5. **Tests, the first must fail before the fix:** `tests/tv-app-contract.test.ts` (or a `lib/tvApp` unit test): a
   wrapper called with a deadline already past does **not** call the hook and returns `false` (fails today: the hook
   runs); within the margin → not called; well before → called and its answer returned; no argument → called. Update
   the pinned timeout (line 79, `toBe(300)` → `1000`) and the two shell-constant checks (lines 118, 124 follow the
   constant). `tests/tv-vega-contract.test.ts`: the bridge's `askRemote` passes the deadline to the hook (run in the
   VM as today). `tests/tv-vega-app.test.ts`: its "300 ms timeout + late answer" case moves to 1 s; the injected script
   carries a deadline. Fire OS: `testDebugUnitTest` and `lintDebug` in `native-tv` (the Phase 3 handoff got 32/32).
6. **Check on the Android TV emulator** (`hightop_tv_api29`, debug build on a scratch page that defines the hooks, as
   in the Phase 3 handoff §6): a page busy for 2 s → after 1 s the shell's own action, and the page's menu does
   **not** open or close afterwards; a page busy 500 ms → the page acts, the shell doesn't.
7. Don't bump versions here; 9.5's release does.

##### 9.5 — Release Fire OS and Vega 1.1.1 (Sonnet 5.5 / medium)

Starts once 9.4 is committed **and** Amazon has approved 1.1.0 (Fire OS vc5, Vega build 2; `npm run fire-tv:release`
stops while a release is in review). Doesn't block Phase 10, and Phase 10 doesn't block it. Per CLAUDE.md "Native app
releases": run `npm run test` and `npm run lint` first; `npm run fire-tv:release` (it bumps from `build.gradle.kts`
itself: 1.1.1 / vc6; don't bump by hand); Vega 1.1.1 with the next `BUILD_NUMBER` (`native-tv-vega/src/config.ts`,
`package.json` and lock root version) by the Vega runbook named in `docs/fire-tv-app-plan.md` Phase 14.1. Amazon
console traps are in `docs/tv-remote-control-plan_PHASE_3_HANDOFF.md` §5. Record what was submitted in the handoff
and the Status line.

### Phase 10 — Ship (Sonnet 5.5 / medium)

Push `feat/tv-remote-control`, open one PR, `gh pr checks <n> --watch`, merge when green. No preview build needed.
Update the Status line and memory.

### Phase 11 — Real-TV check (Andrew + Sonnet 5.5 / medium)

On a Fire TV with the 1.1.0 store build, with the remote and then the Amazon Fire TV phone app: open the menu, pick
each screen, Back closes the menu and doesn't exit, every button opens the menu, a person who hasn't seen it finds
Change venue without help, ☰ opens it, change venue both ways (QR: the TV lists the bar and the remote confirms; typed code), the prompts read clearly to someone who isn't tech-savvy, a scheduled Live Trivia
test game (60 / 30 reminders and the 15-minute switch, return after final), a Category Blitz pop-up, a QR scan with
location refused (falls back to the code), a prospect just added with Add Venue appearing in the list at the bar, and a display code typed on the TV. Then the same core steps on Vega. Add the list to `docs/tv-display-physical-device-checklist.md` as a
new section.

### Phase 12 — Cost compare (Haiku 5.5 / low)

Compare state-request counts, origin reads and bytes by `view` against Phase 4's baseline; report material changes
to Andrew.

### Phase 13 — Remove the old phone connect path (Sonnet 5.5 / medium)

After Phase 10 has been live at least a day (a pairing code lives 10 minutes, so no phone can still hold the old page),
delete `POST /api/owner/tv-app/connect` and `claimTvPairing` (`lib/tvConnect.ts`), plus any helper only they use
(check with grep). Delete or rewrite the tests that cover them; keep the AZ1 contract test passing. Check Vercel logs
for requests to the old route since Phase 10 first; if any arrived, report to Andrew before deleting. No migration:
the `tv_device_pairings` `venue_id` / `claimed_at` columns and the status route's claimed branch go unwritten after
this, but leave them (dropping columns is a separate migration Andrew would have to approve). Proof: `npm run test`, `npm run lint`,
`npx tsc --noEmit`. Commit on a new branch; ship it with the next website batch, not alone (CLAUDE.md §Batch pushes).

## Andrew's steps

- **Any time after Phase 3:** to see work on a real TV, turn on ADB debugging on a Fire TV once (Settings → My Fire
  TV → Developer options), keep `npm run dev` running, and ask the agent to run `npm run fire-tv:dev`.
- **Phase 2:** open the mockups file the Phase 1 handoff names; pick or change each frame.
- **Phase 11:** update the Hightop Challenge TV app on a Fire TV (it updates itself once Amazon approves 1.1.0), then
  follow the checklist with the remote and with the Amazon Fire TV app on your phone.

## Standing rules

- The screen menu is a website screen inside the TV app only; the shells only pass Back and ☰ to it
  (`window.HightopTvRemote`, read only through `lib/tvApp.ts`).
- One press, one action (Phase 9.4): the shells pass a deadline (`now + TV_REMOTE_ANSWER_TIMEOUT_MS`, 1 s), and a page
  asked within `TV_REMOTE_ANSWER_MARGIN_MS` of it answers `false` without running its hook. Page hooks are added only
  through `registerTvRemote`, never by setting the global; the page's and both shells' timeouts stay one number
  (`tests/tv-app-contract.test.ts`).
- The TV's chosen screen is an input to `selectVenueScreenState`; no precedence logic in the client. The view list is
  `TV_VIEWS` in `lib/tvView.ts`; Auto's output is pinned byte for byte by `tests/fixtures/venue-screen/auto-golden.json`.
- A TV on any channel except Auto never changes by itself; one with nothing on says so, and only one whose read failed falls
  back to Auto (`docs/tv-channels-plan.md` C2, which replaced D4's switch at 15 minutes; `docs/tv-live-game-polish-plan.md` G6–G8).
- The chosen screen lives on the TV (no list of past venues); a connection still grants a venue id only.
- No venue search on the TV. The only list is the venues players can see within 100 m of a phone that scanned this
  TV's QR (D22): names only, max 10, never a hidden venue or one whose display is off. The phone's location grants nothing; the remote confirms
  (D23). The QR page never asks anyone to sign in (D25).
- Change venue is always on the menu, and any button opens the menu (except Left and Right on a group game's channel with two or
  more games, which flip between them: `docs/tv-channels-plan.md` C11).
- The TV never announces another channel's game: no pop-up, corner countdown or title card
  (`docs/tv-channels-plan.md` C4). Every remote
  press goes through `useTvMenu` (the Change venue panel gets its presses from there, `TvChangeVenueControls`).
- Change venue never forgets the TV's venue before a new one is confirmed; the QR loop is `useTvPairing` only.
- TV prompts name the button in plain words with the remote-ring icon; never "OK" on screen (D16).
- `?tvtest=1` works only in development builds; the debug TV build never goes to a store.
- Menu focus lives in `useTvMenu`'s `TvMenuFocusStore`, read only by `TvMenu` (`useTvMenuFocus`); `VenueScreenClient`
  re-renders only when the menu opens or closes, and the game screen (`ScreenBody`, memoized) never for the menu. A
  held arrow moves once per frame at most (docs/tv-app-smoothness-plan.md Phase 6, `tests/tv-menu-smoothness.test.ts`).
- The menu's focus resting 250 ms on a screen tile preloads that screen with the poll's own request
  (`venueScreenStateUrl`, `lib/tvScreenPreload.ts`; one answer per screen, kept 3 s; a move aborts it). A pick shows the
  server's answer (D10) from the preload, or keeps the old screen until its answer comes, and swaps by a 250 ms
  opacity fade with both screens on show (`ScreenLayer` in `VenueScreenClient`); poll-driven changes keep
  `ScreenTransition` (docs/tv-app-smoothness-plan.md Phase 7, `tests/tv-screen-switching.test.ts`).
