# Hightop Challenge TV: new logo reveal

**Status (2026-12-29):** Phases 1–4 and the code review (CR1) done. The review found 5 small bugs and no way for the logo
to stay up for good. Their fixes are **CR1.1–CR1.3, awaiting Andrew's OK**; then Ship. Andrew picked **Spotlight** and the
**warm chime** (L10, L11). Branch `feat/tv-logo-reveal` (from `main` `dd0d0710`), worktree
`.claude/worktrees/tv-logo-reveal`, not pushed, nothing live. Handoff: `docs/tv-logo-reveal-plan_PHASE_CR1_HANDOFF.md`.

Replaces the intro parts of `docs/tv-app-smoothness-plan.md` (D3–D7) and
`docs/venue-display-hype-and-intro-stinger-plan.md` §8. Read the Standing rules of the second, and of
`docs/fire-tv-app-plan.md`, before any phase.

## Summary for Andrew

**Why you don't see the logo.** The TV app is told to play it only on a brand-new launch. If the app was still open in
the background (someone pressed Home, or the stick slept), reopening it skips the logo on purpose. Confirmed on a Fire
TV emulator on 2026-12-29: a brand-new launch played it, reopening after 5 seconds didn't, and reopening after 5 minutes
didn't.

**Why it can look bad when it does play.** It's a 2.3 MB video downloaded from the internet, and it can't start until the
website has loaded. On slow Wi-Fi it turns into a few frozen pictures.

**The fix.**
- **The logo reveal moves inside the app.** It's a few small pictures and a soft chime stored on the Fire Stick. It needs
  no internet, so slow Wi-Fi can't touch it.
- **It starts the moment the app opens,** and the bar's screen loads behind it. Today that time is a blank dark screen.
- **It plays every time the app appears:** launch, back from Home, or the stick waking up.
- **The explosion is gone.** The new one is about 2.5 seconds, logo only.
- TVs using a web browser get the same look in a lightweight web version.

**What you'll do:** pick one of three samples and a chime (Phase 1), then a short check at your Fire Stick (Phase 5).
Amazon has to approve the app update, so the full fix reaches TVs after that.

**Cost:** goes down. No new services, database work or scheduled jobs, and the 2.3 MB video goes away.

**One limit:** if someone switches off only the TV and the Fire Stick keeps running, the app never closed, so there's
nothing to replay when the TV comes back on.

## Evidence (2026-12-29)

App open, current code (same shell as Fire OS 1.1.1 vc6), Android TV emulator, live site, venue `venue-uptown`:

| Case | Result |
|---|---|
| Fresh launch, fast internet | Plays. Video starts 0.76–1.16 s after the intro mounts; the skip cutoff is 1.5 s |
| Home, reopen after 5 s | No intro. `onResume` loads nothing |
| Home, reopen after 306 s | No intro. The page reloads as `…/screen?intro=skip` |

Display page in desktop Chrome with throttled network (cold cache, 258-frame video):

| Speed / delay | Intro mounts at | Dropped / total frames |
|---|---|---|
| Full | 1.4 s | 0 / 258 |
| 10 Mbps / 40 ms | 1.1 s | 0 / 258 |
| 5 Mbps / 80 ms | 2.4 s | 141 / 245 |
| 2.5 Mbps / 120 ms | 2.6 s | 64 / 86 |
| 1.2 Mbps / 200 ms | 4.8 s | 8 / 22 |

The video needs about 4.2 Mbps just to keep up. The emulator draws in software, so its own dropped-frame counts say
nothing about a real stick. **Not tested:** a real stick, and which app version Andrew's stick runs.

## Decisions

| # | Decision | Source |
|---|---|---|
| L1 | The reveal plays **every time the app appears**: fresh launch, back from Home, wake from sleep; even mid-game. Not after Reload, Change venue, a crash restart or a "Can't connect." retry. Replaces smoothness D4. | Andrew, 2026-12-29 |
| L2 | **Short soft chime**, about 1 s, made by us (synthesized, so no licence). Andrew approves it. | Andrew, 2026-12-29 |
| L3 | **Logo only.** No "IT'S GAME TIME." in the reveal, about 2.5 s. The 2.15 s tagline rule still holds for ads. | Andrew, 2026-12-29 |
| L4 | **The shell draws it, from files inside the app.** No video, no web page, no network. | Planner: the only way Wi-Fi can't affect it, and it covers the load. |
| L5 | **Only position, scale, rotation and opacity move**, on at most 4 pre-made pictures. No blur, particles, canvas, video or animated masks. | Planner: the cheapest work for a stick's GPU. |
| L6 | **The cover waits for the page.** After 2.5 s it lifts as soon as the page says it's ready; until then the finished logo holds with a slow glow. | Planner: the logo replaces today's blank screen. |
| L7 | **It can never trap a TV.** The cover lifts at whichever comes first: page ready, page finished loading plus 4 s, "Can't connect.", a renderer crash, or 15 s. | Planner, from the "stuck intro" reports of 2026-12-17. |
| L8 | **One look, three players:** Fire OS, Vega, and a light web version (browser Display URL, dashboard Expand, older app versions). One timeline, pinned by a test. | Planner. |
| L9 | The small bursts at go-live and final standings stay. They're game moments, not the logo. | Planner; Andrew can overrule. |
| L10 | **Look: A, Spotlight.** | Andrew, 2026-12-29 |
| L11 | **Chime: 2, Warm.** It plays even where a venue's screen sound is off, because the app can't know that setting before the page loads. | Andrew, 2026-12-29 ("sound is OK") |

**Not doing:** patching reopen behaviour for older app versions from the website. Amazon updates the app by itself, and
the page would flash the old screen before the logo.

## The three concepts (Phase 1 makes them move)

All sit on the navy canvas (`#020617`), about 2.5 s, ending in a 0.35 s fade to the bar's screen.

- **A. Spotlight (recommended).** A soft blue glow comes up. The logo fades in and settles from 94 % to full size. One
  band of light crosses it, then a single star glints on the top coin with the chime. Most like a TV network ident.
- **B. Lock-up.** "HIGHTOP" slides in from the left and "CHALLENGE" from the right. They click together on the chime with
  a tiny settle. Needs the logo cut into two pictures along its jagged middle edge.
- **C. Coin turn.** One gold star coin turns slowly in the centre. On its last turn it becomes the logo, with a coin-like
  chime. The flip is only a horizontal squeeze, so it's very light.

**Cheap light band:** a narrow clipped window moves across while a brighter copy of the logo inside it moves the opposite
way by the same amount. It works with plain transforms on all three players. If it looks hard-edged, use an opacity pulse
of the bright copy instead.

## Phases

| Phase | What | Model / effort | Why |
|---|---|---|---|
| 1 | Moving samples of A, B and C plus 3 chimes; Andrew picks | Opus 5.6 / medium | Creative judgement and artwork cutting, but throwaway code. |
| 2 | Final artwork, chime and timeline; web version; "ready" signal; remove the explosion video | Opus 5.6 / high | Shared renderer on every display, with strict never-get-stuck rules. |
| 3 | Fire OS app: built-in reveal | Opus 5.6 / high | App lifecycle, and a cover over the whole screen. A mistake strands a bar's TV. |
| 4 | Vega app: the same reveal | Opus 5.6 / medium | Phase 3 settles the design, but Vega sound can break its keep-awake trick. |
| CR1 | Code review of the whole plan; fixes become CR1.1… | Opus 5.6 / high | Gates the store builds. |
| CR1.1 | **Remedial (F1, F5), awaiting Andrew's OK:** website: no second logo in Try demo; no late chime | Sonnet 5.6 / medium | Two small fixes, fully specified, with the tests named. |
| CR1.2 | **Remedial (F3), awaiting Andrew's OK:** Fire OS: the logo waits while one page hands over to the next | Opus 5.6 / high | Changes when the cover lifts; a mistake hides a bar's TV. |
| CR1.3 | **Remedial (F2, F4), awaiting Andrew's OK:** Vega: free a late chime; a held button does nothing after the logo | Opus 5.6 / medium | Focus and sound quirks, but the behaviour is measured and the fix is written. |
| Ship | One PR; CI; merge (website live) | Sonnet 5.6 / medium | Runbook steps. |
| 5 | Check on the Fire OS stick with Andrew, before the store | Opus 5.6 / medium | Real-hardware numbers; a wrong reading ships a stutter. |
| Release | Fire OS and Vega store submissions | Sonnet 5.6 / medium | Scripted, with runbooks. |

Commit after each phase on `feat/tv-logo-reveal`. Push once, at Ship.

## Phase details

### Phase 1: samples
1. Build one self-contained page, `docs/tv-logo-reveal-plan_PHASE_1_MOCKUPS.src.html`: 16:9 stage, buttons A / B / C,
   replay, and chimes 1–3. Obey L5, so nothing is shown that the stick can't do. Fade into a real display screenshot.
2. Art comes from `public/brand/web/htc-logo-1254.webp` (transparent). Cut in code with `sharp`; never redraw the logo.
3. Synthesize the chimes in a small script, `scripts/make-tv-chime.mjs` (WAV, then `afconvert` to AAC; there's no
   ffmpeg on this Mac). Soft attack, about 1 s, quieter than today's boom.
4. Check it in a browser at 1920×1080, then give Andrew the page to watch.

**Done when:** Andrew's concept and chime are recorded here as L10 and L11.

### Phase 2: assets, timeline and web version
1. **Assets, new file names** (`/brand/web/*` is cached forever): `htc-reveal-*-v1.webp` with the logo about 760 px, all
   pictures together ≤ 150 KB; `htc-reveal-chime-v1.m4a` ≤ 30 KB. Commit the script that makes them.
2. **Timeline:** `components/venue-screen/logoRevealTimeline.ts`, pure: start, end, from, to and easing per layer, plus
   `REVEAL_MIN_MS` 2500, `REVEAL_FADE_MS` 350, `REVEAL_PAGE_GRACE_MS` 4000 and `REVEAL_MAX_MS` 15000.
3. **`TvLogoReveal.tsx` replaces `TvIntroStinger.tsx`.** Server-rendered navy cover; preload the pictures; start when they
   have decoded; animate `transform` and `opacity` only, on the compositor. Pictures not ready 2.5 s after mount: skip
   with a 300 ms fade. Keep the CSS failsafe and its "late start" rule (smoothness CR1.2). Reduced motion: still logo.
   Chime is best-effort, with no prompt. Keep the `tvPerfMark` events and `data-testid`.
4. **Ready signal:** `notifyTvScreenReady()` in `lib/tvApp.ts` (the only reader of the bridge) calls the optional
   `window.HightopTV.screenReady()`. Call it when the display has mounted and painted, and when the Connect screen is
   showing. **Never** on `/tv-app` while it's redirecting to a remembered venue. It carries no data. In a browser or an
   older app it does nothing.
5. **Remove:** `htc-stinger-v1.mp4`, the boom and shine files, `scripts/stinger-video/`, `render-stinger-video.mjs` and
   `encode-stinger-video.swift`. `fx/useFx.ts` and `fx/fxEmitters.ts` import `STINGER_SEED`, `easeOut`, `prog` and `rng`
   from `stingerTimeline.ts`: move those first, and move `isIntroDisabled` / `isIntroSkipped` / `withIntroDisabled`.
6. **Tests and rules:** rewrite `tests/venue-screen-intro-stinger-contract.test.ts` for the new rules (L5, fail open,
   sizes, no video). Update the bridge list in `tests/tv-app-contract.test.ts`, the hype plan §8, the smoothness plan's
   status line, `CLAUDE.md`'s "Venue display intro stinger" row, and `docs/tv-display-physical-device-checklist.md` §F.

**Done when:** in throttled Chrome at 1.2, 2.5 and 5 Mbps with a cold cache the reveal is complete or cleanly skipped,
never partial; `intro=0` and `intro=skip` still skip; tests, lint and typecheck pass.

### Phase 3: Fire OS app (`native-tv/`)
1. **Cover:** a view above the WebView and below the "Can't connect." layout in `activity_main.xml`, with the Phase 2
   pictures and chime bundled in `res/`. Today's `htc_logo.png` is only 320 px; don't stretch it.
2. **Smoothness:** creating the WebView blocks the UI thread, so start the animation on the first frame *after* it
   exists. Hardware layers during the animation only. If Phase 5 shows stutter, draw from a `SurfaceView` with its own
   thread.
3. **When it plays (L1):**
   - Fresh launch, and `onStart` after a real `onStop`. Not a bare `onResume` (a dialog closing).
   - Put the plain navy cover up in `onStop`, so the old screen never flashes on return.
   - `savedInstanceState != null` has two meanings. A crash restart: no reveal. Android closed the app in the background
     and someone reopened it: play. Mark the crash case explicitly.
4. **The page never plays its own:** every load now uses `intro=skip`, including the first.
5. **Lifting (L6, L7):** `TvBridge.screenReady()` runs on a background thread, so post to the main thread. `load()` resets
   "ready"; a return within 5 minutes keeps it. Put the decision in a pure class (`RevealGate`, beside `TvRecovery.kt`).
6. **Offline:** the reveal plays in full, then "Can't connect." shows.
7. **Remote:** once the page is ready, any press ends the reveal and does nothing else. Before that, Back leaves the app.
8. **Animations turned off on the device** makes Android animators finish instantly. Show a still logo for 1.2 s and time
   the cover with a clock, not the animator's end.
9. The R8 rules must keep `screenReady`. The timeline numbers match Phase 2's, pinned in `tests/tv-app-contract.test.ts`.

**Done when:** `RevealGate` unit tests cover every row of L1 and L7; on the emulator the reveal shows on launch, after
5 s and after 5+ min away, and with the network off, but not after ☰ Reload, Change venue or a killed renderer; a page
that never signals still appears within 15 s.

### Phase 4: Vega app (`native-tv-vega/`)
1. A `LogoReveal` component above the WebView, React Native `Animated` with `useNativeDriver: true`, same pictures,
   timeline and gate rules, driven by the app state manager. `bridge.ts` gets `screenReady` → a `screen-ready` message,
   checked with the nonce like the others.
2. **Sound trap:** `keepAwake.ts` holds the screen on with a silent audio player, and other audio can stop it. Play the
   chime first and start keep-awake when it ends, or after 3 s. If the chime can't be made safe, ship Vega silent and
   tell Andrew.
3. Only one WebView, ever (see the note in `App.tsx`). Sizes scale from the screen width, as in `Screens.tsx`.

**Done when:** unit and contract tests pass; the Virtual Device shows every Phase 3 case; keep-awake still holds past the
screensaver time after a reveal. Real-stick smoothness on Vega stays **unverified** unless Andrew has that stick.

### CR1, Ship
- **CR1:** `/code-review high` on the whole branch. Look hardest at ways the cover could stay up, a late "ready" from the
  previous page, sound during background, and Vega keep-awake. Findings go in a table here as CR1.x, "Awaiting Andrew's
  OK".
- **Ship:** push once, one PR, one CI wait, merge, then check the live display. The website must be live before the store
  builds: they rely on its ready signal, and `REVEAL_PAGE_GRACE_MS` covers a missing one.

## Findings of the code review (CR1, 2026-12-29)

`/code-review high` on `dd0d0710..128837d3`, then each finding checked by running it. All were introduced by this branch.

| # | Finding | Where | Severity | Failure scenario | Fix | Phase |
|---|---|---|---|---|---|---|
| F1 | **Try demo plays the website's own logo and chime inside the new apps.** Shown: with `?intro=skip` in the URL, the reveal still mounts. | `components/venue-screen/TvDemo.tsx:58` | Medium | Open Try demo: the web logo plays, against L1 and L4. Leave the app there for over 5 minutes and come back: the app's logo, then the web one. | Try demo never plays it | CR1.1 |
| F2 | **Vega: a chime player that gets ready after its cue is never freed.** Shown with a slow `initialize()`; it took 12–13 ms on the Virtual Device, so it needs a very busy stick. | `native-tv-vega/src/chime.ts:60`, `src/useRevealCover.ts:53` | Low | The silent player stays open until the app leaves the screen. Whether that disturbs keep-awake is unknown. | A missed cue frees it | CR1.3 |
| F3 | **Fire OS: the logo can lift before the bar's screen arrives.** Shown on the emulator: `/tv-app` finished, the display took 8 s to answer, the cover lifted after 4 s, over the old page. The live `/tv-app` always finishes loading before it moves on (measured at three speeds). | `native-tv/app/src/main/java/com/hightopchallenge/tv/MainActivity.kt` `shouldOverrideUrlLoading` | Medium | Remembered venue, and the display takes over 4 s to answer (very weak Wi-Fi): an empty dark screen, then the display pops in. Against L6. | Moving to another page counts as loading | CR1.2 |
| F4 | **Vega: a button held past the end of the logo acts on the app.** Shown on the Virtual Device: ☰ repeats every 0.2 s and OK also repeats; Back is reported only on release. | `native-tv-vega/src/App.tsx` `useTVEventHandler`, `hardwareBackPress` | Low | Hold ☰ over the logo for half a second: the menu opens. Press Back as the logo ends: the app closes. | A press that began under the logo does nothing later | CR1.3 |
| F5 | **Web: a late chime can ring over the live screen.** Shown: a cue delayed by 1 s still plays, and nothing stops it. | `components/venue-screen/TvLogoReveal.tsx` `ring` and the cleanup | Low | A TV browser stalls for about a second mid-logo; the chime sounds after the logo has gone. | Skip a cue that is over 0.4 s late | CR1.1 |

**Checked and fine:** ways the cover could stay up (every path ends by 15 s), a crashed or thrown-away page, sound in the
background, a missing network, and keep-awake after a normal reveal. F3 isn't a Vega problem: Vega reports the new page
as soon as the old one moves on.

**Plausible, unverified, no phase:**
- Vega's "inactive" state (perhaps an Alexa overlay) counts as leaving, so the logo would replay after it. Only
  "background" was seen. Check if a real Vega stick is ever at hand.
- On Vega, a page that first draws just as a reload replaces it could send its "ready" for the new page. The worst
  result is a brief dark screen.

### CR1.1: website (F1, F5)
1. F1: pass `intro={false}` in `TvDemo.tsx`. Try demo isn't the app appearing (L1), so this holds in browsers and older
   app versions too. No other prop changes.
2. F5, in `TvLogoReveal.tsx`: note `performance.now()` when the reveal starts. In `ring()`, do nothing if more than
   `REVEAL_CHIME_AT_MS + CHIME_LATE_MS` has passed. In the cleanup, also pause the chime when `currentTime` is still 0,
   so a sound still downloading can't start later. A chime already sounding rings out, as now.
3. Tests that must fail first, in `tests/components.tv-logo-reveal.test.ts`: `<TvDemo />` mounts no
   `tv-logo-reveal`; a cue that runs 1 s late never calls `play`; a reveal that finishes with the sound not begun pauses
   it. To fake a stall, stub `performance.now` to jump ahead without running the timers.

### CR1.2: Fire OS (F3)
1. `RevealGate.kt`: add `pageLeaving()`. It does what `pageLoading()` does and makes `pageFinished` and `pageReady` be
   ignored until the next `pageLoading()`: the old page can still finish after it starts to leave.
2. `RevealCover.kt`: `pageLeaving()`, then `schedule()`. Call it in `shouldOverrideUrlLoading` where the main frame's
   navigation is allowed, beside `mainFrame.follow(url)`. `onPageStarted` and `load()` already call `pageLoading()`.
3. Don't put this in `MainFrameLoad.follow`: `handleBack` uses it for Try demo → Connect, which never starts a new page.
4. The 15 s cap must still win when the next page never comes.
5. Tests that must fail first, in `RevealGateTest.kt`: finished, then leaving, then 10 s: still up; the old page's late
   finish and "ready" change nothing; the new page's "ready" lifts it; no new page: lifts at 15 s.
6. Repeat the emulator run in the CR1 handoff §6: with the display 8 s late, the cover must hold until "page ready".

### CR1.3: Vega (F2, F4)
1. F2: in `chime.ts`, `ring()` without a player calls `release()`, so a late `prepare()` frees what it made. Test in
   `tests/tv-vega-app.test.ts`: `initialize` resolves after the cue; expect no `play` and one `deinitialize`.
2. F4, ☰, OK and the arrows: remember the button of any press the cover took. While it's held, its repeats
   (`eventKeyAction` 0) do nothing, even after the cover has gone; its release (1) forgets it. Keep the focus off the
   WebView until then (`FocusCatcher` stays, the cover invisible), or the page gets the repeats itself. Give up
   waiting after 5 s, so a lost release can't lock the remote. Leaving the app forgets it too.
3. F4, Back: Vega sends its press, its release and `hardwareBackPress` together when it's let go, so there's no way to
   know it was held. Ignore a Back that arrives within 600 ms of the cover going.
4. Put the rules in `revealGate.ts`, pure, with cases in `tests/tv-vega-reveal.test.ts`; the wiring in
   `tests/tv-vega-app.test.ts`. Must fail first: ☰ held through the fade asks the page nothing; a new ☰ press after the
   release does; a Back 300 ms after the cover went doesn't exit, one at 700 ms does.
5. Run it on the Virtual Device: `inputd-cli button_press KEY_MENU --holdDuration 2500` over the logo (also `KEY_ENTER`).

### Phase 5: Fire Stick check
Sideload with `npm run fire-tv:dev -- <tv-ip>` (`native-tv/README.md`; `--replace-store-build` forgets the venue). First
record the app version already on the stick. Targets:

| What | Target |
|---|---|
| Opens showing the reveal | 20 of 20: 10 launches, 5 back from Home, 5 after sleep |
| Smooth | ≤ 2 % late frames during the reveal (`adb shell dumpsys gfxinfo com.hightopchallenge.tv framestats`), and smooth to Andrew's eye |
| First movement | ≤ 1 s after opening |
| Weak Wi-Fi (hotspot limited to about 2 Mbps) | Looks identical; the logo holds until the screen is ready |
| Wi-Fi off | Full reveal, then "Can't connect." |
| Stuck covers | 0 |

This also covers the intro part of the smoothness plan's Phase 11.

### Release
Check vc6's review status first; the script stops while a release is in review. Fire OS 1.2.0:
`npm run fire-tv:release -- --minor`. Vega 1.2.0, build 5: bump `src/config.ts` and `package.json`, `scripts/build.sh`,
then upload in the console (steps and traps: `git show feat/tv-smoothness:docs/TV_APP_SMOOTHNESS_RELEASE_HANDOFF.md`).
Record the versions here and tell Andrew when Amazon approves.

## Cost
Per TV, first open: about 2.3 MB of video today, about 0.2 MB in a browser after Phase 2, and nothing for the reveal in
the new apps. Requests per open don't increase; reopening the app adds none. The app grows by roughly 0.2 MB.

## Risks

| Risk | Answer |
|---|---|
| The cover hides a working screen | Five separate ways to lift, a 15 s cap, unit tests, and 20 opens on the stick |
| A stutter while the page loads behind it | Start after the WebView exists; light layers only; `SurfaceView` fallback |
| It covers a moment in a live game | About 2.5 s, only when someone opens the app (Andrew's choice, L1) |
| Vega's screen sleeps because of the chime | Chime before keep-awake; ship silent if needed |
| Amazon's review is slow | Ship already replaces the explosion on fresh launches; only the reopen fix waits for the app |
