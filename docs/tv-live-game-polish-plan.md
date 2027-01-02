# TV games: smooth on a Fire Stick, a QR code during play, and schedules that show at once

**Status (2027-01-02):** Phases 1 (speed readout, lab check), 2 (small question pictures), 3 (lighter Live Trivia effects), 4
(quieter screen), 5 (lighter effects, the other games), 6 (a QR on every game screen, m:ss), 7 ("nothing on" screens), 8
(scheduled games show at once), CR1 (code review: 4 findings), CR1.1 (the first screen animates), CR1.2 (games over two weeks
away) and CR1.3 ("no games" only when every league answered; its migration is on production) committed, not pushed.
Handoff: `docs/tv-live-game-polish-plan_PHASE_CR1.3_HANDOFF.md`. Branch `feat/tv-game-polish`, worktree `.claude/worktrees/tv-game-polish`,
cut from `origin/main` at `b29468f9`. **Next: Phase 9 (ship), once Andrew has read the Supabase peak (step 3).**

Builds on the plans below. Read the **Standing rules** of each before any phase:
`docs/venue-display-hype-and-intro-stinger-plan.md`, `docs/live-trivia-pregame-and-display-cleanup-plan.md`,
`docs/live-trivia-display-media-and-standings-plan.md`, `docs/fire-tv-app-plan.md`, `docs/tv-app-smoothness-plan.md` and
`docs/tv-channels-plan.md`.

## Summary for Andrew

| You asked for | What's happening now | What changes |
|---|---|---|
| **No more choppiness** | Two likely causes, below. Neither is mainly the Wi-Fi | Small pictures and lighter effects, on every game |
| **Minutes and seconds between rounds** | The screen prints the raw seconds: "525 s" | "8:45". Category Blitz's break has the same flaw and gets the same fix |
| **A QR code during games** | It was deliberately left off questions and answers | Bottom-right corner on every game screen. It offers the app or the phone's browser |
| **Scheduled games show at once** | 20 to 40 seconds to reach the TV, then on Auto up to another 75 seconds for its turn in the rotation | About 2 seconds |
| **"No game scheduled"** | An empty channel quietly turns into Auto | Each empty channel says so. Auto never shows an empty channel |

**Why it's choppy**

1. **The pictures are far too big.** The TV draws them about 770 pixels wide, but downloads the originals. The Mona Lisa
   is a 94 MB file, and 16 other paintings and photos are over 2 MB. Some maps are 3.6 MB drawings that the
   stick has to trace line by line. This part also depends on the Wi-Fi.
2. **The effects are the kind a Fire Stick is worst at.** Each word of a question flies in with its own blur, and the
   countdown ring has 48 separately glowing lines. The screen also refreshes itself twice a second while a question just
   sits there.

These come from reading the code and measuring the files. They haven't been confirmed on a real stick, so Phase 10 checks
them on yours.

**Is instant scheduling expensive?** No. Your server already sends out a message when a game is scheduled, and phones listen
for it. The TV will listen too. Asking the server four times as often would be the expensive way, and still slower.

**Cost overall:** lower than today. During a question each TV asks the server about 60 times a minute; that drops to about 8.
No new scheduled jobs and no paid services. No app store release: TVs load the website.

**Needs you:** about 20 minutes at a TV after it ships (Phase 10). To see which stick you have: Settings → My Fire TV →
About. A TV that is already on keeps the old version until you choose **Reload** in its menu.

## Decisions

| # | Decision | Source |
|---|---|---|
| G1 | **Same look, lighter, on every display.** Keep colours, slides and fades. No moving blurs or glows. A question appears as a whole, not word by word. One version, not a separate one for sticks. | Andrew, 2027-01-01 |
| G2 | **The join QR goes in the bottom-right corner during play**, the same spot and size as on the round break. Long questions shrink to fit. Amends fire-tv D16, which kept it off questions, reveals and Category Blitz rounds. | Andrew, 2027-01-01 |
| G3 | **Every game screen on the TV carries a QR.** | Andrew, 2027-01-01 |
| G4 | **One QR per screen still holds.** Crowd Sourced's lobby and rematch keep their own join code. A Crowd Sourced game in play gets the corner QR, which leads to the app, since nobody can join that game midway. | Planner, from G3 and crowd-sourced TV D1 |
| G5 | **The QR stays `APP_DOWNLOAD_URL`** (`hightopchallenge.com/app`). That page already offers the store and "No thanks, play in the browser". The corner reads "Scan to play" with "App or browser" under it. | Planner. It does what Andrew described with no new page. |
| G6 | **Every channel with nothing on says so** and stays on its channel. It never turns into Auto. Replaces tv-remote-control D11. | Andrew, 2027-01-01 |
| G7 | **Auto never shows an empty channel.** With no Live Trivia scheduled, Auto skips Live Trivia, as today. | Andrew, 2027-01-01 |
| G8 | **A failed read is not "nothing on".** The empty message needs a successful read that found nothing. | Planner, standing rule "missing data is unknown" |
| G9 | **A break countdown reads m:ss.** Question clocks stay in seconds (60 or less). | Andrew (Live Trivia); planner for Category Blitz |
| G10 | **Scheduling reaches the TV by message, not by faster polling.** The 20 s poll stays as the safety net. | Planner: about 2 s at almost no cost |
| G11 | **On Auto, a newly scheduled game's slide shows right away**, then the rotation carries on. Only when Auto is idle; it never interrupts a game. | Planner, from "see a game as soon as it is scheduled". Small change to tv-channels C3. |
| G12 | **No preloading of the next question's picture.** The state API is public, so it would show the picture early. Small files make it unnecessary. | Planner. Revisit only if Phase 10 shows pictures arriving late. |
| G13 | **Phones get the small pictures too.** They load the same huge files today. | Planner: same fix, one place |

## Targets

Judged in Phase 10 on Andrew's stick with the on-screen readout.

| What | Target |
|---|---|
| Question on screen, nothing changing | 50+ fps, no frame over 100 ms |
| Question appearing, answer, game start, round break | 40+ fps, no frame over 150 ms |
| Question with a picture | Same as above; picture visible within 1 s of the question |
| Newly scheduled game on an idle TV | Within 3 s |

## What the code shows (read 2027-01-01 at `b29468f9`)

**Pictures** (`data/live-trivia/categories/` links; rendered by `TvQuestionMedia.tsx`, phones by `components/trivia/QuestionImage.tsx`)
- The frame is 920×690 canvas px, about 767×575 real px on a 1080p TV.
- 49 links go to `upload.wikimedia.org`; 18 are already `/thumb/` versions and 31 are the full-size originals. Of the 28
  whose size Commons reported, 17 are over 2 MB and 10 over 5 MB: Mona Lisa 94 MB /
  83 megapixels, David 48 MB / 60 MP, The Night Watch 37 MB / 163 MP, Napoleon 12.6 MB, Van Gogh 10.7 MB, Monet and
  American Gothic 7 MB / 30 MP each. A decoded 83 MP picture needs
  about 330 MB of memory, which can kill a stick's renderer.
- Wikimedia answered a burst of test requests with HTTP 429, so hotlinked pictures can also fail outright.
- 90 links are local SVG maps (`public/maps`, 62 MB in all). Nine are 2.3–3.6 MB with about 120 very long paths.
- 71 local PNG maps (about 240 KB, 960 px) and 80 Unsplash photos (800 px, about 100 KB) are fine.

**Effects**
- `TvQuestionReveal.tsx`: every word is its own `motion.span` animating `filter: blur(10px)`; `CountdownRing` draws 48
  SVG lines, each with a `drop-shadow` filter, inside an element that scales in the last 5 s; the category chip has
  `backdropFilter`; there is also a blurred sweep, `LightStreak` and `EdgeGlow` (a full-screen gradient that pulses).
- `TvGoLiveTakeover.tsx` (game start): three full-screen wipes, a white flash, a `blur(22px)` title and a canvas burst,
  while the question mounts and animates underneath.
- `TvRoundBreak.tsx`: blurred title, blurred rows, a blurred outgoing question, a 90 px `boxShadow` wipe, `layout` on each
  row, and a countdown that pulses for the whole break.
- `TvAnswerReveal.tsx`: a `blur(18px)` answer, and a rail animated by `width`.
- `TvLetterReveal.tsx`: a letter scaled from 6.5× with `blur(24px)`, blurred categories, a `drop-shadow` ring.
  `TvBlitzResults.tsx`: blurred rows and `layout`. `TvFinalStandings.tsx`: a `blur(2px)` and a `drop-shadow`.
- Always running: two 1100 px drifting washes (`BrandStage`), a pulsing header glow and a header sweep (`VenueTitle`), and
  the full-screen twinkle canvas (`StageTwinkles`) on questions and reveals.
- `fxQuality.ts` starts at `full` on anything with more than 2 cores, which includes these sticks.

**Refreshing**
- During a question or reveal the TV polls every 1 s (`getVenueScreenPollIntervalMs`) and also ticks its own clock every
  1 s, so the whole screen re-renders about twice a second.
- `AutoScaleToFit` measures in a layout effect with no dependency list: each of those renders forces a full layout.
- The countdown is `nowMs - updatedAtMs`, TV clock minus server clock. A TV whose clock is wrong shows a wrong countdown.

**Schedule delay**
- Idle polls every 20 s; the answer is shared for 15 s and served stale for 15 more (`app/api/venue-screen/state/route.ts`).
  A single TV therefore often gets an answer one poll old: 20–40 s. On Auto the slide then waits its turn (15 s a slide).
- `lib/liveShowdownAdmin.ts` already sends `schedule_updated` on the public channel `live-trivia-session:<venueId>` when a game
  is created, edited or deleted (lines 708, 1050, 1083, 1153). Phones listen (`app/trivia/live/page.tsx:401`). The TV doesn't.

**Empty channels**
- `selectScreen` in `lib/venueScreen.ts` ends with `hasSomething ? idleScreen(input, held) : selectAutoScreen(input)`. That is
  the fall back to Auto.

## Phases

| Phase | What | Model / effort | Why this tier |
|---|---|---|---|
| 1 | Speed readout you can open with the remote, and a repeatable lab check | Sonnet 5.6 / medium | Well-specified diagnostics; no data or auth |
| 2 | Small, self-hosted question pictures for TV and phones | Opus 5.6 / high | Changes what the shared trivia engine sends to both; credits and crops must survive |
| 3 | Lighter effects: Live Trivia, game start, and what runs behind every screen | Opus 5.6 / high | Shared renderer under many standing rules |
| 4 | Quieter screen: ask the server at the right moments, measure only on change | Opus 5.6 / high | The poll loop drives every game's timing; a mistake shows a late answer or a stuck screen |
| 5 | Lighter effects: Category Blitz, Snatchphrase, Crowd Sourced, idle slides | Sonnet 5.6 / high | Repeats Phase 3's pattern; high because each game has its own effect rules |
| 6 | QR on every game screen; m:ss countdowns | Sonnet 5.6 / high | Specified layout, but tight space on a fixed canvas |
| 7 | "Nothing on" screens for empty channels | Opus 5.6 / high | Changes the one function that decides what every TV shows |
| 8 | Scheduled games show at once | Opus 5.6 / high | Live messages, shared cache and the poll loop together |
| CR1 | Code review of Phases 1–8; findings become CR1.x | Opus 5.6 / high | Review of a renderer every TV uses |
| CR1.1 | The first game screen animates again, and so does the Pick 'Em glow (findings 1, 2). **Done 2027-01-02** | Opus 5.6 / high | Small, tested fix, but in the swap every game screen uses |
| CR1.2 | A weekly or daily game that starts over two weeks away counts as scheduled (finding 3). **Done 2027-01-02** | Opus 5.6 / high | In the trivia engine, next to code that decides prizes |
| CR1.3 | "No games to pick right now." only when every league has answered (finding 4). Has a migration. **Done 2027-01-02** | Opus 5.6 / high | Production database change |
| 9 | Ship: one PR, CI, merge, check production | Sonnet 5.6 / medium | Runbook steps |
| 10 | Real-TV check with Andrew, against the targets | Opus 5.6 / medium | Mostly a checklist, but it must diagnose anything still choppy |
| 11 | Cost compare, 7 or more days after Ship | Haiku 5.5 / low | Reading numbers against estimates |

Phases run in order on one branch, one commit each, no push until Phase 9 (CLAUDE.md "Batch pushes"). Nothing here touches
`native-tv/` or `native-tv-vega/`, so there is no store release. The only migration is CR1.3's, applied 2027-01-02.

## Phase details

### Phase 1 — Readout and lab check

1. `TvPerfReadout` needs `?tvperf=1`, which the store apps can't pass. Add a remote shortcut: with the menu open, five Up
   presses on the top row within 3 s toggles it. Put it in `useTvMenu.ts`, store it as `lib/tvPerf.ts` does today, and
   keep it out of the menu's own behaviour (Up on the top row still does nothing else).
2. Add rows to the readout: system (Fire OS or Vega, from the user agent), worst frame since the last screen change, and
   the current effects tier. Mark `question`, `reveal`, `break`, `golive` and `picture` events with `tvPerfMark`.
3. `scripts/tv-perf-lab.mjs`: Playwright Chromium at 1920×1080 with CPU ×6, opening `?mode=` fixtures with the state API mocked.
   It records average fps, worst frame, long tasks and layout count for: idle question, question appearing, question with a
   picture, reveal, go-live, round break, Category Blitz round and results. Run scenes in parallel pages only if the numbers
   stay stable; otherwise in sequence, about 5 s each. Write a JSON baseline next to the handoff.
   The lab can't reproduce a stick's graphics chip: use it to compare before and after, never as proof of the targets.
4. Tests: extend `tests/tv-perf-contract.test.ts` (shortcut toggles; still no requests; still nothing without the flag).

**Done when:** the shortcut works with `?tvtest=1` in a desktop browser, and the baseline file is saved.

### Phase 2 — Small question pictures

1. `scripts/build-question-media.mjs` (uses `sharp`, already installed): collect every picture link in
   `data/live-trivia/categories/**`, download or read it, fit it inside 960×720 without enlarging, save WebP at about
   quality 80 to `public/question-media/<hash>.webp`. Aim for under 150 KB each. Wikimedia rate-limits: fetch slowly, retry on
   429, and ask for a `/thumb/` width of 1280 or so rather than the original. Send no personal details in the user agent.
2. **File names must not give the answer away.** `geography-map-texas.png` does today. Use a hash of the source link.
3. The script also writes `data/live-trivia/question-media.json`: source link → `{ file, credit, fit }`.
   **Trap:** `toQuestionMedia` works out the credit and the crop from the link itself (`/maps/`, `wikimedia.org`). Once the
   link changes those are lost, so they must come from the manifest. Photo credits are a licence condition.
4. Resolve links on the server only, where `lib/liveShowdownEngine.ts` builds its questions (about lines 979 and 1001), so the
   TV and the phone both get the small file and the manifest never reaches a browser. No entry: keep the original link, so a
   new question still works. `trivia_questions` and the JSON files aren't changed.
5. `TvQuestionMedia`: keep the frame reserved, fade the picture in by opacity once `decode()` resolves, and mark `picture`.
   Keep the load-failure rules (a failed file removes the frame).
6. Find out whether the nightly question pipeline can add a picture link. If it can, run the script there or list it as an
   open item. Don't add a test that would block that pipeline without telling Andrew.
7. Check `next.config` and `proxy.ts` serve `/question-media/*` publicly with a long cache. Leave `public/maps` in place: Speed
   Trivia and older links may use it.
8. Tests: manifest covers every current link; no file over 200 KB; credits and fit match what `toQuestionMedia` gives today for
   every link; the payload never contains `/maps/`. Update `tests/live-trivia-display-media-contract.test.ts` and
   `tests/lib.questionMedia.test.ts`.
9. Look at every converted picture once in a contact sheet. Maps must keep readable outlines and highlight colours.

**Cost:** about 290 files, roughly 25 MB in the repo. Less traffic than today.

**Done when:** the lab's picture scene is no slower than its plain question scene, and the contact sheet has been checked.

**As built, where it differs:** Unsplash photos (80) stay linked. They were found through Unsplash's API, whose rules require
its own address, and they are already about 100 KB under names that say nothing (`mustStayLinked` in `lib/questionMedia.ts`).
So 211 files, 10 MB. The file name hashes the picture as well as the link, so a changed picture never meets an old cached copy.
A photo that fills its frame is sized to cover 960×720, not to fit inside it.

### Phase 3 — Lighter effects, Live Trivia and shared

Rule for this phase and Phase 5: **while something moves, only `transform` and `opacity` change.** Static glows are fine when
they're drawn once and don't sit inside something that animates or re-renders each second.

1. `TvQuestionReveal`: the question fades and rises as one block. Replace the ring's 48 filtered lines with two static
   segment layers, or one stroked circle, with no filter; only the lit part changes once a second. Drop `backdropFilter` and
   the blurred sweep. Keep the colour change at 10 s and 5 s. The last 5 s keep one pulse, on the number only.
2. `EdgeGlow`: draw once, animate opacity only; check its cost in the lab and make it a still edge if it stays expensive.
3. `TvAnswerReveal`: no blur; the rail uses `scaleX`, not `width`. The question's start size must still match the question
   screen (`lib/tvType.ts`).
4. `TvGoLiveTakeover`: one wipe, no white full-screen flash, no blur, smaller burst. Mount the first question only when the
   takeover is nearly done, so the two never animate together. Keep "fires only on a real start".
5. `TvRoundBreak`: fade and slide the title and list; drop the blurs, the shadowed wipe and the endless countdown pulse. Keep
   `layout` only for a real change of places, if the lab shows it's cheap.
6. `TvFinalStandings`: remove the blur and the filter; bake the glow into a static gradient.
7. `VenueTitle`: the chip glow becomes static and the header sweep stops while a game is in play.
8. `BrandStage`: hold still during a question, reveal or round; drift on idle and waiting screens.
9. `fxQuality.ts`: inside the TV app (`isTvApp`) start at `lite`. Everywhere else is unchanged.
10. Tests: `tests/tv-light-effects-contract.test.ts` fails if a file in `components/venue-screen` animates `filter`, uses
    `backdropFilter`, or puts `drop-shadow` on SVG parts. List Phase 5's files as allowed exceptions, and empty that list in
    Phase 5. Keep the "nothing replays on a poll" and reduced-motion tests passing.

**Done when:** the lab shows a clear gain on every Live Trivia scene, and before/after screenshots show the same look.

**As built, where it differs:** the red edge in the last 5 s fades in once and holds, on Category Blitz too (pulsing it cost
64 slow frames in 4 s). The stage and header hold still for the whole game, breaks and standings included. "We're live" now stays
up for its full 1.6 s: it used to fade out after about 0.7 s by mistake. The round break's list arrives with its title, not
before it. The final standings' slow background pulse is gone; the screen is nudged against burn-in like the idle screens.
The pre-game countdown's glow became a still gradient too. The twinkles stay until Phase 6 puts a QR on these screens.

### Phase 4 — A quieter screen

1. **Ask at the right moments.** In `getVenueScreenPollIntervalMs`, a Live Trivia question or reveal is asked about when it is
   due to end (plus about 150 ms), then every 1 s until the phase changes, with a 10 s safety poll in between. Round
   breaks: the same with the 4 s pace becoming 10 s. Category Blitz rounds: the same pattern. The final standings keep their pace.
   Check the engine's 2 s hold for a closest guess (`CLOSEST_GUESS_HOLD_MS`) so a late result still appears.
2. Return the time left from the server's numbers, never a length written into the client. The unreleased branch
   `feat/game-timing-and-graders` changes the answer time from 60 s to 45 s.
3. **Count down from arrival.** Record when each answer arrived on the TV's own clock and count from there, so a wrong TV clock
   can't bend the countdown. Cover `revealEndsAt`, which is compared with the TV clock today. Use one helper for all
   screens.
4. `setIsRefreshing` re-renders the screen around every poll but is shown only on an error or a debug screen: keep it
   in a ref unless one of those is up.
5. `AutoScaleToFit`: measure on mount, on content change (a `contentKey` prop, or a `ResizeObserver` on the content), on slot resize
   and after fonts load, not on every render. Its header comment explains why it was written the other way; the overflow
   tests must still pass with the longest names and questions.
6. Clock ticks should re-render only the countdown, not the question or the list: split the clock into its own component on
   the Live Trivia and Category Blitz screens, and `memo` the rest.
7. Tests with fake timers: the change of phase is asked for within 300 ms of its due time; about 8 requests a minute during a
   question; a TV clock 30 s fast or slow shows the right countdown; a failed request at the change retries at once.

**Done when:** those tests pass and a mocked three-question run in the browser changes screens on time.

**As built, where it differs:** the TV keeps one estimate of the server's clock (`lib/tvServerClock.ts`) instead of an arrival time
per answer, because idle answers are shared and can be 30 s old. `secondsRemaining` now carries fractions; phones still get whole
seconds. A safety poll is skipped within 12 s of a change. Category Blitz's break keeps its 4 s pace (scores are still coming in)
but lands on the next round. A question without its text, or a reveal without its answer, is asked about every second. The first
request after a page opens mid-game comes within 1 s, since loading makes the countdown late. The closest-guess hold never
affected the TV: its answer doesn't wait for the winner.

### Phase 5 — Lighter effects, the other games

Apply Phase 3's rule to `TvLetterReveal`, `TvBlitzResults`, `SnatchphraseScreen` and `TvSnatchphraseBoard`, `crowdSourced/*`,
`TvPickEmBoard`, `TvIdleAttract`, `TvTicker`, `TvCrowdSourcedSlide`, `SquaresTvScreen` and `BracketTvScreen`. The Category Blitz
letter keeps its landing, without blur and from no more than about 2.5×. For the Crowd Sourced crowd canvas, check that it
redraws only when something moves, and cap it at 30 fps in the TV app if the lab shows it is slow.

**Done when:** the contract test's exception list is empty and the lab shows no scene slower than before.

**As built, where it differs:** the drifting colours behind the screen now hold still on the idle slides too, as they do during
games: they cost more than everything on the slide and most slides cover them. The Crowd Sourced and Snatchphrase clock rings move
a step a second with their number, like the other games' rings. A Crowd Sourced question arrives as one block, not word by word.
Crowd Sourced draws only its clock again each second. `TvCsLobby` (names change sides) and `TvCsHowTo` (inside a drawing) keep
separate `x`/`y` props. The halo behind the "Get the app" code is lit
and still, with one ring going out from it instead of two. Two faults found and fixed: the first ticker a TV showed never scrolled, and a TV that started on
"Get the app" showed it standing still. The photographers' names and the six maps (Phase 2's questions) were done here as well.

### Phase 6 — QR on every game screen, and m:ss

1. `venueScreenShowsCornerQr` returns true for every Live Trivia and Category Blitz phase, and for a Crowd Sourced game in play
   and its standings. Its lobby and rematch keep their own code (G4). Snatchphrase already has it. Squares and Bracket
   are switched off; leave them for fire-tv phase R2b.
2. Corner text: "Scan to play", with "App or browser" under it (`TvAppDock`, so every screen matches).
3. **Make room; never overlap.** The dock plus its margin is about 300 canvas px tall at the bottom right
   (`TV_APP_DOCK_LOW_REACH_PX` × 1.2).
   - Question with a picture: the ring, the picture and the QR stack in the right column. Shrink the ring to about 200 and the
     picture to at least 640×480; move the round pips left. Question without one: text may use the full width above the dock.
   - Reveal: the same picture column; the rail ends before the dock.
   - Category Blitz round: the category list ends above the dock or keeps left of it. Six categories with the longest real names.
   - Crowd Sourced in play draws over the whole TV: find a spot that hides no guesses, names or clock.
4. The QR never moves, fades or is covered: bursts and confetti end above it (`appDockClearArea`), and `StageTwinkles` stays
   off these screens. It mustn't re-render each second.
5. Countdowns: `TvRoundBreak` and `TvBlitzResults` use one shared m:ss formatter ("8:45", "0:09") and lose the "s". Check the phone's
   break screen already reads m:ss.
6. Tests: a table of every screen → exactly one QR; boxes don't overlap at 1920×1080 and 1280×720 with the longest question, a
   picture and a long answer; 525 s reads "8:45", 9 s reads "0:09". Update the QR lines in the standing rules of the fire-tv,
   pre-game and crowd-sourced TV plans, and any tests that pin "never on a question".
7. Put screenshots of each screen in the handoff for Andrew.

**Done when:** the overlap test passes and a phone scans the code from a full-screen desktop window on a question with a picture.

**As built, where it differs:** Category Blitz's categories sit left of the code, with the letter and clock moved right. Crowd
Sourced in play has a second spot (left of the Walk-Ins panel, words above, on a dark card), and its pot, miss lights and
banner were adjusted. The small ring beside a picture has no "Seconds" under its number. The phone scan is Andrew's
(screenshots in the handoff); software decoded the code on every screen.

### Phase 7 — "Nothing on" screens

1. Keep the decision in `selectVenueScreenState`. A held channel with nothing to show returns the **idle** state with a new
   `emptyChannel: <view>` field, not a new mode. **Why:** a TV stays on the same loaded page for days. An old page that
   gets an unknown mode draws a blank screen; one that gets an extra field carries on as Auto, as today.
2. A channel stays itself during a Live Trivia game too, which matches tv-channels C2.
3. **Unknown is not empty (G8).** `lib/venueScreenCarousel.ts` returns `null` both for a failed read and for nothing found
   (`readAllTimeLeaderboard`, `readPrizes`, the sports reads). Add which slides' reads failed. For those, keep today's
   fallback and never claim there is nothing.
4. `TvEmptyChannel.tsx`, drawn from `TvCarousel`'s place: the channel's name, one line, the corner QR. No ticker, no dots.

   | Channel | Line |
   |---|---|
   | Live Trivia | No Live Trivia game scheduled. |
   | Pick 'Em | No games to pick right now. |
   | Leaderboard | No scores yet. |
   | Prizes | No prizes right now. |
   | Crowd Sourced, Category Blitz or Snatchphrase switched off here | Not available here. |

   The Leaderboard needs three players, so "No scores yet." must be true: with one or two, say "Not enough players yet."
   Category Blitz and Snatchphrase with nobody playing keep their waiting screen, and Crowd Sourced its "Play" slide: those
   games start whenever people want.
5. Auto is untouched: `tests/fixtures/venue-screen/auto-golden.json` must pass unchanged, plus a new test that no Auto
   answer ever has `emptyChannel` (G7).
6. Update tv-remote-control D11 and the tv-channels standing rules to point here.

**Done when:** every view × (something, nothing, failed read) is covered by tests, and Live Trivia's empty screen changes
to the "Next Live Trivia" slide when a game appears.

**As built, where it differs:** `emptyChannel` is `{ view, fewPlayers? }`, so the Leaderboard has both its lines. The reads name
the slides they *know* are empty (`nothingFound`), not the ones that failed, so anything forgotten counts as unknown. A channel
known to be empty before the slide data (Live Trivia, or a game switched off here) doesn't read it: a TV on an older page shows
"Get the app" there, not the full rotation, until it is reloaded. "No games to pick right now." also needs the shared sports
copy to be fresh and no pick window on a sport other than the NFL, and "No prizes right now." needs no open prize the TV leaves
out (Squares, Bracket). In those cases the channel is Auto, as before. The screen is drawn by `TvCarousel`, so it fades to and
from the slides and the code stays still.

### Phase 8 — Scheduled games show at once

1. The display listens to `live-trivia-session:<venueId>` for `schedule_updated` whenever it is polling (not in the
   thumbnail, debug modes or Try demo). One connection per TV, shared with the Snatchphrase and Crowd Sourced ones. Use the name from
   one shared, browser-safe helper instead of the two copies there are now.
2. On a message: ask the server at once, and at most once every 5 s. The channel is public, so anyone could send a
   message: treat it only as "ask again", and trust nothing in it.
3. **Trap: the shared answer is up to 30 s old.** Asking again would return the old schedule, and a later poll could bring it
   back after the new one showed. For 45 s after a message, send `fresh=1`; the route answers those with `no-store`. It is a
   different address, so it never mixes with the shared copy. Ignore an idle answer whose `updatedAt` is older than the one on screen.
4. G11: on Auto and idle, a game that wasn't there before, or whose time changed, puts the "Next Live Trivia" slide up for its
   15 s, then the rotation carries on from it. A deleted game's slide goes at once.
5. Broken connection: nothing changes from today (20 s poll). On reconnect, ask once.
6. Check the send covers every way a game is scheduled: the Partner Dashboard, Admin, repeats, edits and deletes. List any path in
   `lib/ownerSchedule.ts` that changes a game without sending, and fix it.
7. **Cost:** one open connection per TV and a handful of messages a day. Look up this Supabase plan's connection limit and current
   peak in its dashboard before shipping, and tell Andrew if TVs could pass it. The alternative, polling every 5 s, would
   take an idle TV (12 hours a day) from about 65,000 requests a month to about 260,000, and would still take up to 10 s.
8. Tests: a message leads to one `fresh=1` request; a burst leads to one; an old shared answer doesn't undo the new one; the
   slide jumps on Auto only when idle.

**Done 2027-01-02, differing in:** a burst leads to one request at once and one more when the 5 s are up, or the last of several
quick changes would wait for the next poll. Moving a game to another venue, and Admin's force-advance, sent nothing to the venue that
needed it; both do now. Step 7's current peak couldn't be read (the dashboard was signed out): see Phase 9 step 3.

**Done when:** with two browser windows and a mocked channel, a new game shows within 3 s on Auto and on the Live Trivia channel.

### Phase CR1 — Code review

Review the whole branch against `main` and this plan's standing rules. Write each verified finding as a row and a remedial
phase (CLAUDE.md "Code review findings become remedial phases"). Look hardest at: a poll that never comes back, a countdown that
disagrees with the phone, answers or answer-like file names in the question payload, missing photo credits, and "nothing on"
shown after a failed read.

**Done 2027-01-02.** All four findings were reproduced. None is a security hole, a leak, wrong points or lost picks.

| # | Finding | Where | Kind | Severity | What goes wrong | Fix | Phase |
|---|---|---|---|---|---|---|---|
| 1 | The first game screen after "We're live" doesn't animate | `components/venue-screen/VenueScreenClient.tsx:381`, `ScreenTransition.tsx:32` | Introduced (Phase 3) | Medium, looks only | The game screen now waits for the takeover to clear, then mounts new. framer treats it as the page's first screen and blocks every entrance in it. The Category Blitz letter is already parked in its corner while the sparks burst in the empty centre; the first question snaps in; its last 5 seconds don't beat | Tell `ScreenTransition` when it mounts after a takeover | CR1.1 |
| 2 | The gold glow on a Pick 'Em score never shows | `components/venue-screen/TvPickEmBoard.tsx:224` | Introduced (Phase 5) | Low, looks only | Pick 'Em is the first slide the carousel shows: picked from the menu, or back from a game. Same cause. The ribbon and gold border still show | Clear the presence context around the glow | CR1.1 |
| 3 | "No Live Trivia game scheduled." when one is | `lib/liveShowdownEngine.ts:1112`, shown by `lib/venueScreen.ts:672` | Engine limit pre-existing; the sentence is new (Phase 7) | Medium | A weekly or daily game whose first night is more than 14 days away: the engine looks 14 days ahead. The phone's lobby misses it too. One-time games are fine. None of the 26 schedules on production on 2027-01-02 is affected | Look at the first night when it is still ahead | CR1.2 |
| 4 | "No games to pick right now." before the feed has answered | `lib/tvSportsSnapshot.ts:166` | Introduced (Phase 7), breaks G8 | Medium | Claiming a league, a feed that didn't answer and a failed write all move `due_at` ahead, and a future `due_at` counts as "looked at". After a night with no TV on, a Pick 'Em channel can say it for a poll or two on a day with games; with the feed down, for as long as that lasts | Record when each league last answered | CR1.3 |

### Phase CR1.1 — The first screen animates

**Done 2027-01-02**, as written below. Findings 1 and 2. Cause: framer passes `AnimatePresence`'s `initial={false}` down to everything inside
its first child, for as long as that child stays, including parts that mount later.

1. Run `npm run build && node --import tsx scripts/verify-tv-first-screen-entrances.mjs`. **It must fail** on its four cases and pass its
   two controls (about 30 s).
2. `ScreenTransition`: new prop `enterFirst = false`, used as `<AnimatePresence mode="wait" initial={enterFirst}>`.
3. `VenueScreenClient`: `ScreenBody` gets `afterTakeover={liveTakeover !== null}` and passes it as `enterFirst` to its
   `ScreenTransition`s. framer reads it only on the first render, so it doesn't matter that it turns false later. Don't keep the
   transition mounted under the takeover instead: `mode="wait"` would then delay the game by another 0.55 s.
4. `TvPickEmBoard`: wrap the glow in `<PresenceContext.Provider value={null}>`, as `TvIdleAttract` does. Same around the seconds in
   `TvQuestionReveal.tsx:324`, so they also beat on a TV reloaded in the middle of a question.
5. Tests: the script now passes. Add to `tests/tv-light-effects-contract.test.ts` that the glow and the seconds sit in that provider, and a
   DOM test that `ScreenTransition` starts its first child at opacity 0 with `enterFirst` and at 1 without. Update the pin at
   `tests/tv-screen-switching.test.ts:288`.
6. A page reloaded in the middle of a game must still show its screen at once, with no entrance. The script doesn't cover this (its
   page always opens on an idle slide): check it in the DOM test.

CR1 tried steps 2–4 in a scratch copy: the script passed, and of the 146 related test files only that pin failed.

**Done when:** the script and the full suite pass.

### Phase CR1.2 — Games that start over two weeks away

**Done 2027-01-02**, with one addition (step 5). Finding 3. No migration.

1. **Failing test first**, in `tests/lib.live-trivia-occurrence-dates.test.ts`: with its `makeSchedule()` (weekly, first night
   2026-06-20 at 23:00 UTC) and now = 2026-06-01 12:00 UTC, `getLiveShowdownState(now, "venue-riverside").nextSchedule?.startTime` is
   `2026-06-20T23:00:00.000Z`. It is null today. Same for `recurring_type: "daily"`. Add two that pass already: a one-time game,
   and now = 2026-06-24, which gives 2026-06-27. The file's table mock throws for other tables: let those answer empty.
2. Fix only `findRelevantSchedules` (`lib/liveShowdownEngine.ts:1131`): when `enumerateScheduleOccurrences(row, nowMs)` is empty and the row's
   `start_time` is still ahead, use `enumerateScheduleOccurrences(row, firstStartMs)`.
3. **Don't change `enumerateScheduleOccurrences`.** Prizes, results and seeding call it with their own dates
   (`lib/liveTriviaRankedRewards.ts`, `lib/results/adapters/liveTrivia.ts`), and a wider window could change what they pay.
4. The TV and phone already word a date over a week away as "Jun 20 · 7:00 PM" (`lib/venueScreenIdleLine.ts`). On Auto, the "Next Live
   Trivia" slide now also shows for these games, as it already does for one-time games.
5. Added while checking it in the browser: Venue Home now offers Remind me and Add to calendar for these games, and both look the game
   up with `findUpcomingScheduleOccurrence`, which also stopped at 14 days ("This game isn't scheduled any more."). It and
   `findRelevantSchedules` now share `currentOrFirstOccurrences`. Test: `tests/lib.live-trivia-upcoming-occurrence.test.ts`.

CR1 tried step 2 in a scratch copy: the new tests and the Live Trivia and prize tests passed.

**Done when:** the new tests and the full suite pass.

### Phase CR1.3 — "No games" only when every league has answered

**Done 2027-01-02** (Andrew: "Execute CR1.3"). Finding 4. Migration `20261231204700_tv_sports_answered_at.sql`, applied to production the same
day. One change from the steps below: an answer counts for 6 h 40 min, not 6 h 10 min (step 4).

1. **Failing tests first**, in `tests/lib.tvPickEm-data.test.ts` (block "what was read and had nothing"): at `SUNDAY`, with no games and every
   league's last answer on 2026-12-26 at 02:00 UTC, `nothingFound` has no `pickEm` when `due_at` is 2 minutes ahead (just claimed), nor when
   it is 30 minutes ahead (the feed didn't answer). Both say `pickEm: true` today.
2. Migration: `alter table public.tv_sports_refresh add column if not exists answered_at timestamptz;`. Nullable, no default, no
   backfill. The table is server-only and keeps its grants. The live code names its columns, so it isn't affected. Apply it as CLAUDE.md
   "Database changes" says; `feat/game-timing-and-graders` may have a migration waiting, which must not go with it.
3. `refreshTvSportsIfDue`: set `answered_at` to the run's time only for leagues that answered (`result.ok`), and for none if the games write
   failed. **Use two upserts**, one for the leagues that answered and one for the rest: in a single bulk upsert, supabase-js fills a key
   missing from some rows with null, which would wipe the last good answer.
4. `isTvSportsCopyCurrent`: keep the `due_at` test and also need `answered_at` within `TV_SPORTS_EMPTY_REFRESH_MS + TV_SPORTS_NO_REPLY_REFRESH_MS +
   COPY_OVERDUE_MS` (6 h 40 min: the longest a healthy league waits, plus the retry after a miss. This said 6 h 10 min, which would have
   dropped the message for 20 minutes after one miss). So a routine refresh never makes the message flicker, and one missed answer doesn't either.
   A read that fails, such as before the migration, still means "unknown", which shows Auto.
5. Tests in `tests/lib.tvSportsSnapshot.test.ts`: `answered_at` is written for a league that answered, and not for one that didn't or when the
   write failed. Give the existing rows in `tests/lib.tvPickEm-data.test.ts` (`refreshedAt`) an `answered_at`.

**Cost:** none to speak of: one more small write per refresh, no more reads or feed calls.

**Done when:** the tests pass and the column exists on production.

### Phase 9 — Ship

1. Check whether `feat/game-timing-and-graders` has merged. It changes `LiveTriviaRevealScreen.tsx`, `lib/liveTriviaShared.ts` and the
   engine's timing. Merge `main` in and re-run everything, whichever goes first.
2. Run `npm run lint`, `npx tsc --noEmit` and the Vitest suite split into shards, at the same time. Run the build on its own
   afterwards: never at the same time as the typecheck.
3. Ask Andrew for the peak number of connections in Supabase (Reports → Realtime). Each TV that is on adds one. Pro includes
   500 at peak, then $10 a month per 1,000 (supabase.com, 2027-01-02). Tell him if TVs could pass it.
4. Push, one PR, `gh pr checks <n> --watch`, merge. **Merge only when no Live Trivia game is running.**
5. CR1.3's migration (`20261231204700`) had to go in before the merge: **applied 2027-01-02**.
6. On production, check a picture question's payload, the `fresh=1` headers and one `/question-media/` file. TVs already on need
   **Reload** from the menu: tell Andrew.

### Phase 10 — Real-TV check (Andrew, about 20 minutes)

1. Settings → My Fire TV → About: note the model and system. Open the TV app, choose Reload, open the readout (menu, Up five times).
2. Schedule a short Live Trivia game at a test venue with the TV on Auto: seconds until it shows. Delete it, and watch it go.
   Repeat on the Live Trivia channel, which should first say "No Live Trivia game scheduled."
3. Play a round that includes a picture: read fps and worst frame at the start, a question, a picture question, an answer and the
   break. The break reads in minutes and seconds.
4. Scan the QR from a seat during a question, once with the app installed and once without, through to the game in the browser.
5. Start a Category Blitz round, a Snatchphrase match and a Crowd Sourced game: same look, QR there, smooth.
6. **Still choppy?** Read the numbers before changing anything. Low fps with nothing moving: turn off layers one at a time (stage,
   twinkles, header) with a debug switch. Long tasks: trace over ADB on Fire OS (`npm run fire-tv:dev`). Only pictures
   slow: check load time, then reconsider G12. Write what you find as Phase 10.1.

### Phase 11 — Cost compare

Seven or more days after Ship, compare the `[tv-state]` log lines (`lib/venueScreenUsageCounter.ts`) before and after: requests per
minute in `live-trivia` mode should fall by about 85 %, and idle should stay level. Check Supabase's peak connections. Report
any real difference to Andrew.

## Standing rules (from this plan)

- On the TV, only `transform` and `opacity` animate. No moving `filter`, no `backdropFilter`, no `drop-shadow` on SVG parts
  (`tests/tv-light-effects-contract.test.ts`). Entrances use `enterFrom` (`components/venue-screen/fx/enter.ts`); a glow behind
  something that moves or changes each second is a `StillGlow`. Keyframes with `times` need one easing per step.
- The stage and the header hold still while a game is on screen, and the stage on the idle slides.
- A loop inside `ScreenTransition` or `TvCarousel` doesn't run on the first screen a TV shows: framer passes their
  `initial={false}` down to it. Clear it with `<PresenceContext.Provider value={null}>` (see `TvIdleAttract`).
- A game that follows the go-live takeover enters (`ScreenTransition`'s `enterFirst`); a page opened in the middle of a game shows its
  screen at once (`tests/tv-first-screen-entrances.test.ts`).
- Question pictures are served small, from our own site, under names that don't give away the answer, and keep their credit
  (the photographer's real name from the question's `imageCredit`, unless the name gives the answer away).
  After adding or changing one, run `npm run live-trivia:pictures` and commit what it writes (a test fails otherwise). Unsplash
  photos stay linked, never copied. The manifest (`data/live-trivia/question-media.json`) names the answers: server only.
- Every game screen has exactly one QR. It never moves, fades or is covered.
- A channel with nothing on says so and stays put. Auto never shows an empty channel. A failed read never says "nothing on".
- `tv_sports_refresh.answered_at` is when a league's answer last reached the copy; `due_at` is only when to ask again. "No games" needs
  both for every league. Write them in separate upserts for leagues that answered and leagues that didn't (`lib/tvSportsSnapshot.ts`).
- The TV treats a live message as "ask again", never as information, and asks at most once every 5 s because of them
  (`useLiveTriviaTvChannel`). For 45 s after one it skips the answer shared between TVs (`fresh=1`).
- Every function that writes `trivia_schedules` sends `schedule_updated` to each venue it touches
  (`tests/lib.live-showdown-schedule-change-order.test.ts`). The channel's name comes only from `liveTriviaChannelName`.
- A shared answer older than the screen never replaces it, except the first one after a pick.
- A new screen state is an extra field on a known mode, or is sent only to pages that say they understand it: TVs run old pages
  for days.
- Countdowns follow the server's clock, never the TV's date. A screen reads the time left with `useTvSecondsLeft`
  (`components/venue-screen/useTvClock.ts`), in the smallest component that shows it: a passing second draws nothing else. No length
  of a question or a break is written into the TV. Snatchphrase keeps its own clock (`useTvSecondsUntil`), which follows the same rule.
- What's next (the state, Remind me, Add to calendar) comes from `currentOrFirstOccurrences`, which also finds a first night over two
  weeks away. Prizes, results and seeding use `enumerateScheduleOccurrences`, whose 14-day window must not change.
- When the TV asks the server is decided only in `getVenueScreenPollIntervalMs` and `getVenueScreenRetryDelayMs`.
- `AutoScaleToFit` measures when its `contentKey` changes, not on every render. Put everything that can change the content's size
  in the key, and never the countdown.

## Open questions for Andrew

None block Phase 1. Two planner choices to overrule if you disagree: a newly scheduled game's slide jumps the queue on Auto (G11),
and a Crowd Sourced game in play shows the "Scan to play" QR although nobody can join that game midway (G4).

Answered 2027-01-01, done in Phase 5: show the photographers' real names (yes), and fix the six faulty maps (yes).

From Phase 5, doesn't block a phase:

- **About 70 older maps** leave out a neighbouring country, which is drawn as sea (Cuba's map has no Florida). The
  highlighted place isn't affected. Redraw them with the corrected script?

From CR1.2, doesn't block a phase:

- **Venue Home gives no start date** for a weekly or daily game: "Live Trivia every Wednesday at 7:00 PM", even when the first one is weeks
  away. The TV and the Live Trivia page say "Jan 27 · 7:00 PM". It already did this for a first night 1 to 14 days away. Show the
  date there too when the next game is a week or more away (`formatRecurringScheduleLabel`, `components/venue/VenueGamesPanel.tsx`)?
