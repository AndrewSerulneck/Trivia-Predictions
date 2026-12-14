# TV remote control — Phase 1 handoff (mockups)

## For Andrew

The mockups are ready for you: **https://claude.ai/artifact/33GRxaPLkiWEzzHVxiBSZ3** (private to you). Press **Play** /
**Replay** to see the animations. Mark each part Keep or Change, answer the four choices at the bottom, press **Copy**
and paste the result into the chat. Nothing is built or live.

The four choices:

1. A TV set to Category Blitz or Catchphrase while nobody plays: a waiting screen (recommended) or Auto.
2. Category Blitz pop-up: once per sitting (recommended) or every round (a round starts about every 5 minutes).
3. Keep the small word "Rotates" under Auto, or drop it.
4. While a pop-up is up, OK shows the game (as drawn) or opens the menu as usual.

## For the next agent

**Next:** Phase 2 is Andrew's review (no model). Phase 3 (native shells, Opus 5.5 / high) can run now; it doesn't
depend on the review. Model/effort used for Phase 1: Sonnet 5.5 / high, as planned.

### Starting state

- Branch `feat/tv-remote-control`, committed locally, **not pushed**. Docs only: no app code, database, env or deploy
  change.
- Source: `docs/tv-remote-control-plan_PHASE_1_MOCKUPS.src.html` (self-contained page; Nunito and a QR library from
  CDNs). Published as the artifact above, slug `1083462d-4cd4-454c-a18e-1f6f65a63846`, version `1797206478-9f0b`. To
  republish: publish that file as `index.html` with that slug and base version.

### When Andrew answers

Record the answers as decisions D16+ in the plan, then update Phase 4 step 3 (waiting screen or Auto) and Phase 6
(pop-up frequency, OK behaviour). Don't treat the items below as decided until he does.

### What the frames propose (for Phases 4–7)

The frames are the source for sizes (1920×1080 px). Colours come from `lib/venueScreenBrand.ts`; focus ring is
`TvConnectScreen`'s `FOCUS_RING`. Background screens in the mockups are rough redraws; don't copy them.

- **Hint:** bottom left (left 70, bottom 118), 5 s, never over a QR. Start the 5 s after the intro stinger ends.
- **Menu:** bottom sheet, 350 ms slide up with a 55% dim. Seven equal tiles (line icon + name); the set screen has an
  amber check, focus is the cyan ring. Below: **Change venue** (720 px, filled even unfocused) then **Reload**. Venue
  name top left. Closes on Back or 20 s idle.
- **Change venue:** full screen. Recent venues (max 5, current one excluded, row hidden if none), then the Connect
  screen's two options. Typed code → "Connect to <name>?" with **Connect** focused. **The panel does not use the menu's
  20 s timeout** (scanning takes longer); it stays until Back, so decide in Phase 7 what stops pairing polls (today:
  the code's expiry).
- **Reminder:** top banner (top 54, 220 px tall), 600 ms drop with `SCREEN_EASE`, one glow and one shine, 20 s, 400 ms
  out, then a countdown chip bottom left (bottom 100, 52 px tall) until the switch. Reduced motion: fade only. OK = show
  now, Back = dismiss (the page must return `true` from `back()`), arrows / ☰ = menu. It never covers the dock QR.
- **15-minute switch:** 1.4 s title card ("LIVE TRIVIA" + 15:00), then the existing `TvLiveTriviaPregame`, unchanged.
- **Game-on pop-up:** same banner in the game's colours, "<Game> is on" + "OK · Show", no chip.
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
- Phase 8 (sales "Nearby" list on the phone) has no mockup; the plan didn't ask for one.
