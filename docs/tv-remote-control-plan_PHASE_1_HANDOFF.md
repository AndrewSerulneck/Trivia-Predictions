# TV remote control — Phase 1 handoff (mockups)

## For Andrew

The mockups are ready for you: **https://claude.ai/artifact/33GRxaPLkiWEzzHVxiBSZ3** (private to you). Press **Play** /
**Replay** to see the animations. Mark each part Keep or Change, answer the four choices at the bottom, press **Copy**
and paste the result into the chat. Nothing is built or live.

**Revised 2026-12-13 after your first two notes:** the pop-ups and the menu hint now say "Press the middle button on
your remote …" with a picture of the remote's ring (D16). Change venue no longer keeps a list of past venues: scanning
the TV's code shows the venues within 100 m of your phone, and you tap one (D17). The TV itself can't tell where it is,
so the phone does that part.

The four choices:

1. A TV set to Category Blitz or Snatchphrase while nobody plays: a waiting screen (recommended) or Auto.
2. Category Blitz pop-up: once per sitting (recommended) or every round (a round starts about every 5 minutes).
3. Keep the small word "Rotates" under Auto, or drop it.
4. While a pop-up is up, the middle button shows the game (as drawn) or opens the menu as usual.

## For the next agent

**Next:** Phase 2 is Andrew's review (no model). Phase 3 (native shells, Opus 5.5 / high) can run now; it doesn't
depend on the review. Model/effort used for Phase 1: Sonnet 5.5 / high, as planned.

### Starting state

- Branch `feat/tv-remote-control`, committed locally, **not pushed**. Docs only: no app code, database, env or deploy
  change.
- Source: `docs/tv-remote-control-plan_PHASE_1_MOCKUPS.src.html` (self-contained page; Nunito and a QR library from
  CDNs). Published as the artifact above, slug `1083462d-4cd4-454c-a18e-1f6f65a63846`, version `1797207340-cf36`. To
  republish: publish that file as `index.html` with that slug and base version.

### When Andrew answers

D16 (plain-words button prompts) and D17 (nearby list on the phone replaces past venues) are already recorded, with
Phases 5–8 and 11 updated. Record the remaining answers as D18+ in the plan, then update Phase 4 step 3 (waiting screen or Auto) and Phase 6
(pop-up frequency, middle-button behaviour). Don't treat the items below as decided until he does.

### What the frames propose (for Phases 4–7)

The frames are the source for sizes (1920×1080 px). Colours come from `lib/venueScreenBrand.ts`; focus ring is
`TvConnectScreen`'s `FOCUS_RING`. Background screens in the mockups are rough redraws; don't copy them.

- **Button prompts (D16):** a remote-ring icon (ring with four arrow ticks, middle button lit cyan; `remote()` in the
  mockup) beside plain words. Never the word "OK" on screen.
- **Hint:** bottom left (left 70, bottom 118), "Press any button for the menu", 5 s, never over a QR or the page dots.
  Start the 5 s after the intro stinger ends.
- **Menu:** bottom sheet, 350 ms slide up with a 55% dim. Seven equal tiles (line icon + name); the set screen has an
  amber check, focus is the cyan ring. Below: **Change venue** (720 px, filled even unfocused) then **Reload**. Venue
  name top left. Closes on Back or 20 s idle.
- **Change venue (D17):** full screen. No past-venues list. Option 1 QR (480 px) "Scan with your phone / to see the
  venues near you"; Option 2 type the display code (first box focused). Phone (frame 3B, Phase 8): "Connect TV",
  "Nearby", rows with name, distance and Connect, "Not listed? Type the code on the TV." at the bottom. Typed code → "Connect to <name>?" with **Connect** focused. **The panel does not use the menu's
  20 s timeout** (scanning takes longer); it stays until Back, so decide in Phase 7 what stops pairing polls (today:
  the code's expiry).
- **Reminder:** top banner (top 54, 220 px tall, about 1740 px wide), 600 ms drop with `SCREEN_EASE`, one glow and one shine, 20 s, 400 ms
  out, then a countdown chip bottom left (bottom 100, 52 px tall) until the switch. Reduced motion: fade only. Middle button = show
  now, Back = dismiss (the page must return `true` from `back()`), arrows / ☰ = menu. It never covers the dock QR.
- **15-minute switch:** 1.4 s title card ("LIVE TRIVIA" + 15:00), then the existing `TvLiveTriviaPregame`, unchanged.
- **Game-on pop-up:** same banner in the game's colours, "<Game> is on" + "Press the middle button / on your remote to show it", no chip.
- **Waiting screen:** pre-game layout (title, then 1 Get the app / 2 Sign in / 3 Tap <Game> with the real
  `GameTileFace` and `VENUE_HUB_TILE_SUBTITLE_BY_KEY`; the mockup's tiles are simplified). No corner dock: step 1 is
  the only QR.
- **Held slide** (Pick 'Em, Leaderboard, Prizes): no carousel dots; ticker and dock stay.

### Facts found

- Category Blitz continuous rounds repeat about every 5 minutes while people play
  (`lib/categoryBlitzPool.ts` defaults), so "once per round" (plan D5 / Phase 6) means a pop-up that often. "Once per
  sitting" is client state only; no extra requests.
- The TV's Category Blitz theme is fuchsia (`venueScreenBrand.ts`) while its Venue Home tile is green. The mockups use
  both, as the live app does.

### Verified, and not

- Every frame rendered at 1920×1080 in headless Chromium: no script errors, no TV text under 28 px, only the ticker
  runs off screen (it scrolls). Play/Replay timings and the Copy text checked. No horizontal scroll at 390 px wide.
- Not checked: on a real TV (distance readability), in Safari, or the Copy button inside claude.ai.
- The phone nearby list (frame 3B) is drawn at about 1.25× phone size on a TV-sized stage; its look follows today's
  dark `OwnerShell` Connect TV page. Not checked on a real phone.
