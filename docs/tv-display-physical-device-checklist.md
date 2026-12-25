# TV Display — Physical Device Verification Checklist (Phase 12)

> **Purpose:** Everything in Phases 8–11 was verified in headless Chromium at 1920×1080 (rendering, animation idempotency, `prefers-reduced-motion`, the `/tv` pairing flow, the answer-reveal beat, and the Category Blitz next-round countdown). **This checklist covers only what a headless browser cannot judge:** real-panel color, across-the-room legibility, QR scan-ability, pairing on an actual TV remote, and multi-hour burn-in. It must be run by someone physically on-site with the hardware. Claude cannot execute it.
>
> **2026-11 update:** section F covers the intro stinger, its sound, keep-awake and the new effects (`docs/venue-display-hype-and-intro-stinger-plan.md`).
>
> Companion: `docs/tv-display-brand-and-animation-plan.md` (§0 has the automated-coverage summary).

## Device matrix (test each you intend to support)
- [ ] Smart-TV built-in browser (e.g. Samsung Tizen / LG webOS) — the most constrained target
- [ ] Chromecast / Google TV
- [ ] Amazon Fire TV
- [ ] Apple TV (via a browser app / AirPlay from a laptop) or a generic HDMI set-top box
- [ ] A laptop → HDMI → the venue's actual TV panel (baseline: isolates panel rendering from browser quirks)

Record for each: device, browser/engine + version, panel size, and viewing distance used.

## Setup
1. On the TV browser, open **`hightopchallenge.com/tv`** (production) — do **not** use a localhost URL; TVs can't reach your dev machine.
2. Have a phone ready, signed in as a venue owner, to complete the pairing claim from **Partner Dashboard → Venue Display** (`/owner/display`).
3. To exercise live game phases on-site, either run a real scheduled/continuous game at the test venue, or have an admin drive one. (The `?mode=` debug query still works in production for a static single-phase smoke check: `…/venue/{venueId}/screen?mode=live-trivia|category-blitz|idle` — but it can't show reveal/results transitions.)

## A. Pairing flow (on the real TV)
- [ ] `/tv` shows the neutral "Setting up this display…" splash, then the pairing card — **no flash of "Resuming…"** on a first-time TV.
- [ ] The 6-character code is legible across the room; the code tiles aren't clipped at the panel's overscan edges.
- [ ] The QR code **scans from actual seating distance** (try the farthest table). If not, note the distance at which it fails.
- [ ] Claim the code from the phone → the TV redirects to the venue screen within a few seconds, **no flash-then-bounce**.
- [ ] Power-cycle the TV → it **auto-resumes** to the venue screen without re-pairing (localStorage persistence).
- [ ] Confirm nothing important sits under the panel's overscan mask (some TVs crop ~3–5% on each edge). Header, countdowns, and bottom leaderboard rows especially.

## B. Color & brand on a real panel
- [ ] Live Trivia reads cyan→blue→violet; Category Blitz reads **fuchsia→violet** (not emerald). Confirm the two games are visually distinct across the room.
- [ ] Gradients don't band badly on the panel (cheap panels posterize dark blue/violet washes).
- [ ] The emerald "Correct answer" reveal is clearly green, distinct from the cyan question theme.
- [ ] White question/answer text has enough contrast on the dark canvas at the venue's actual brightness setting.

## C. Legibility at 10 feet (walk to the farthest seat for each)
- [ ] Live Trivia **question** text is readable; long questions still fit (no overflow/clipping).
- [ ] Live Trivia **answer reveal** — the answer and "STANDINGS NEXT" countdown are readable.
- [ ] **Round break** and **Final standings** — all leaderboard rows (test with **7–8 players**, the compaction target from Phase 8) are on-screen and readable; the podium doesn't overlap the runner-up strip.
- [ ] Category Blitz **letter reveal** — the big letter and the 12-category board are legible.
- [ ] Category Blitz **results** — the "next letter in" countdown shows a **real number counting down** (Phase 11 fix), not a stuck 0.
- [ ] Idle attract — venue name, "next up" schedule, and any sponsor slots read clearly.

## D. Motion on real hardware
- [ ] Animations run smoothly (no jank/tearing) at the panel's refresh rate — reveal bloom, letter slam, podium rise, leaderboard cascade.
- [ ] The question→reveal→round-break→next-round sequence transitions cleanly with no flicker or double-fire on the ~1–4s poll.
- [ ] If the TV/OS has a "reduce motion" accessibility setting, enable it and confirm the screen still renders correctly (static fallbacks, no missing content).

## E. Burn-in / long-run (leave running unattended)
- [ ] Leave the **idle** screen up for a multi-hour stretch (2–4h+). Confirm the slow burn-in drift is active (content shifts a few px every ~5 min) and nothing is pinned perfectly static.
- [ ] After the long idle run, check the panel for image retention of static elements (header text, logo). LCD retention usually clears; OLED is the real risk.
- [ ] Confirm the screen recovers gracefully from a network blip (unplug/replug Wi-Fi): it keeps the last frame and resumes polling, no crash-to-blank.
- [ ] Confirm a live game that ends returns the screen to idle (or the next scheduled/continuous state) without manual intervention.

## F. Intro stinger, sound and effects (2026-11 hype update)

Plan: `docs/venue-display-hype-and-intro-stinger-plan.md` (§8 Standing rules). Headless results:
`docs/venue-display-hype_PHASE_6_after/README.md`. Test on a **Fire TV Stick first** (the weakest target).

**Intro stinger (every time the display opens)**
- [ ] Power on the TV / reopen the display URL → the logo bursts in with coins, then **"IT'S GAME TIME."**, then the
  navy fades away to the venue screen in about 4–5 s. It never gets stuck (worst case it vanishes at 5 s).
- [ ] The stinger runs smoothly enough to read as one motion. If it stutters badly, note how many seconds of
  stutter and the device (this is the heaviest thing on the screen).
- [ ] Reload while a game is live → the stinger plays, the game is fully visible right after it, and no game effect
  (burst, streak, confetti) replays for what was already on screen.
- [ ] Dashboard (`/owner/display`): the small preview **never** plays the stinger; **Expand** does.

**Sound**
- [ ] On the TV: the stinger is usually **silent** (TV browsers block sound that starts by itself). That's expected;
  the screen must still play normally. If the TV does play sound, note whether the boom (logo hit) and shine
  ("IT'S GAME TIME.") are in sync and not too loud for the room.
- [ ] On a phone (Chrome and iOS Safari): tap **Expand** on `/owner/display` → the boom plays with the logo hit and
  the shine with the tagline.

**Keep-awake**
- [ ] Leave the display on an evening with nobody touching the remote → no screensaver, no dimming, no sleep.
- [ ] The dashboard preview on a phone does **not** keep the phone awake.

**Effects (each should play once, never on the next refresh)**
- [ ] Idle screen: every ~75 s a shine crosses "Hightop" and coins burst from the Next-up card. Two TVs in the same
  venue burst at the same moment.
- [ ] Live Trivia: light streak on each new question; red edge glow and pulsing timer in the last 5 s; coin/spark
  burst from the green check on the answer; coin pop on the round-break row when a new player takes 1st; coins and
  confetti on final standings.
- [ ] Category Blitz: rings and sparks when the letter slams; winner row shines on results.
- [ ] Go-live: gold coin burst as "We're live" lands.
- [ ] None of the above replays while the screen sits on the same question/round (it refreshes every 1–4 s).
- [ ] Effects never cover the question or answer text for more than a moment.
- [ ] Reduced motion (if the TV has the setting): no bursts, streaks or confetti; text still fades in; nothing
  missing.
- [ ] After a full game night plus a few hours idle, effects still play and the screen isn't slower than at the
  start (if it is, note how long it had been running).

## G. Hightop Challenge TV app on a Fire Stick (plan Phases 5 and 12)

Needs a Fire Stick that runs **Fire OS** (a Vega OS stick can't run this app), app version **1.0.1**, a phone signed in to
a partner account, that venue's 4-character display code, about 3 hours, and a day with live games for G5.

**G1. Install and open**
- [ ] Settings → My Fire TV → About says Fire OS, not Vega OS. Note the stick model and Fire OS version.
- [ ] Appstore search finds Hightop Challenge TV; icon and screenshots look right; it installs.
- [ ] Settings → Applications → Manage Installed Applications → Hightop Challenge TV shows 1.0.1.
- [ ] It opens on "Connect this TV", nothing cut off at the screen edges, no keyboard covering the QR.

**G2. Connect and remote**
- [ ] Signed-out phone scans the QR: sign-in form and "Forgot your password?" only. No "Create an account", no prices.
- [ ] Signed-in phone scans the QR → Connect → the TV shows the display within a few seconds.
- [ ] Menu (☰) → Change venue → Connect screen. Type the display code with the remote → connects.
- [ ] A wrong display code shows an error and can be retyped.
- [ ] Leave the Connect screen 10+ minutes: the code expires; OK gets a new one that works (and doesn't open the keyboard).
- [ ] Try demo plays the screens; one Back press returns to Connect.
- [ ] Menu → Reload reloads. Back on the display leaves the app.

**G3. Stays on and remembers**
- [ ] 2 hours untouched: no screensaver, no sleep, animations still smooth.
- [ ] Home, reopen: straight to the display, no Connect screen.
- [ ] Stick unplugged and back, then TV off and on: reopening goes straight to the display.
- [ ] Away 5+ minutes (Home), reopen: the display reloads and is current.

**G4. Recovery (what 1.0.1 fixed)**
- [ ] Wi-Fi off about 1 minute while the display shows: "Can't connect." within about 15 s. Wi-Fi back: display returns by
  itself within about 30 s.
- [ ] With "Can't connect." showing for a minute: Retry is outlined, and one OK press tries again.
- [ ] Open the app with Wi-Fi off: "Can't connect."; Wi-Fi on: it loads by itself.
- [ ] Wi-Fi off under 10 s: the display is never covered.
- [ ] "Can't connect." → Home → Wi-Fi on → reopen: loads at once.
- [ ] Press the voice button, then dismiss Alexa: the display carries on.

**G5. Screens (game day)**
- [ ] Slides rotate (Next Live Trivia, Pick 'Em, All-Time, Prizes, Get the app; empty ones are skipped), readable across
  the room, scores right, the crowd's games on the Pick 'Em board.
- [ ] Ticker scrolls smoothly on the slides and never on a Live Trivia screen.
- [ ] "Get the app" QR scans from the farthest seat and opens the store or app page; never on a question, reveal or Connect.
- [ ] One hour before Live Trivia: pre-game screen, and it stays. The game takes over right away.
- [ ] A Live Trivia game start to finish: questions, timer, reveal, standings, sound, no lag behind players' phones.

## H. TV remote control (plan `tv-remote-control-plan`, Phase 11)

Needs app **1.1.0 or newer** (Vega 1.1.0 live; Fire OS 1.1.0 once Amazon approves), a phone signed in to a partner account,
the Amazon Fire TV phone app, a scheduled Live Trivia test game at a test venue, and a second venue within range for the
change-venue test. Run H1-H3 with the remote, then H2 again with the Fire TV phone app as the remote. Then H4 on Vega.

**H1. Menu**
- [ ] A person who hasn't seen it finds Change venue without help (note how long and what they pressed).
- [ ] Every remote button opens the menu; so does the on-screen ☰.
- [ ] Pick each screen: it shows. Back closes the menu and does not exit the app.
- [ ] Back with the menu closed on the display still leaves the app.

**H2. Change venue**
- [ ] QR: phone scans, the TV lists the bar, the remote confirms, the display switches.
- [ ] QR with location refused: falls back to the display code.
- [ ] Typed display code works; a wrong code shows an error and can be retyped.
- [ ] A prospect just added with Add Venue appears in the nearby list at the bar.
- [ ] The prompts read clearly to someone who isn't tech-savvy (note any wording they stumble on).

**H3. Channels** (plan `tv-channels-plan`, Phase 10). Website only: no new app build. On a Fire TV. Needs two groups
playing Crowd Sourced, each on its own phones, and a scheduled Live Trivia test game.
- [ ] Menu: all eight channels read clearly from across the room.
- [ ] Crowd Sourced channel, nobody playing: the QR starts a game and the TV shows its lobby.
- [ ] Two games on: the "Which game?" list tells them apart; picking the later one shows it.
- [ ] Left / Right flip between them; the bar covers nothing that matters.
- [ ] While the bar is up the smaller game (crowd, spotlights) draws cleanly and moves smoothly; quick flips don't
      stutter or pile up sounds.
- [ ] The picked group plays a rematch: the TV stays with them. They leave: it goes to the other game.
- [ ] "Show on TV" off: that game is in neither the list nor the flip.
- [ ] TV on Leaderboard through a scheduled Live Trivia game: no pop-up, no countdown, no switch.
- [ ] TV on Auto: Live Trivia's countdown and game show by themselves.

**H4. Vega**
- [ ] Repeat H1, the typed-code part of H2, and on the Crowd Sourced channel the list and Left / Right. One press does
      one action.

## Reporting
For each failure, note: device + browser version, phase, viewing distance, and a photo. File findings back against `docs/tv-display-brand-and-animation-plan.md`. Legibility/overscan issues usually mean a spacing/scale tweak in the relevant `components/venue-screen/Tv*.tsx`; color banding is usually a panel setting, not a code bug.
