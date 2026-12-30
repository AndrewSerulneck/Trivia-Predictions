# TV logo reveal: Phase 4 handoff (2026-12-29)

## For Andrew
The Vega version of the TV app now draws the same logo reveal as the Fire OS one, with the chime, every time the app
appears. The screen still stays awake afterwards. **Nothing is live yet**, and nothing is needed from you. It works on
Amazon's virtual TV; how smooth it looks and how the chime sounds on a real Vega stick is unproven.

## For the next agent

**1. Next phase: CR1**, `/code-review high` on the whole branch against `main`, as written in
`docs/tv-logo-reveal-plan.md`. Findings go into the plan as CR1.x, "Awaiting Andrew's OK". Out of scope: fixing them, any
push, store build or version bump.

**2. Starting state.** Branch `feat/tv-logo-reveal`, worktree `.claude/worktrees/tv-logo-reveal`, local commits only (this
phase is the commit titled "TV logo reveal Phase 4"). Nothing pushed, deployed or submitted. No data, migration, env var or
cron change. The Vega version is still 1.1.2 / build 4.

**3. Decisions.** L1–L11 are settled; don't ask again. Made in this phase:
- **One native-driven clock moves every layer.** Easings can't run natively, so `revealCurve` samples each movement into
  20 ms straight lines. A late frame moves all layers together, so the light can't slip off the logo.
- **`keepAwake.ts` needed no code change.** Its first player starts 30 s after the app appears, and the chime's player is
  gone by about 7 s at the latest. That beats the plan's "or after 3 s".
- **A press is one event on Vega**, so `RevealGate.press` has no press/release halves, unlike Kotlin's `onKey`. There is no
  "renderer gone" either: it ends the app.
- **Pictures not loaded after 2.5 s: no reveal**, plain navy until the page is ready. (Android's decode always answers.)
- **No "animations off" version.** Amazon's package ships an empty `AccessibilityInfo` file, so I didn't rely on it.
- Time comes from `performance.now()`: a stick corrects its wall clock after starting, which could hold the cover up.

**4. Files** (`native-tv-vega/`).
- `src/revealGate.ts`: the rules (twin of `RevealGate.kt`). `src/revealTimeline.ts`: the website's numbers, plus the curves.
- `src/useRevealCover.ts`: timers and state (twin of `RevealCover.kt`). `src/LogoReveal.tsx`: drawing. `src/chime.ts`: sound.
- `src/App.tsx`: reports loads, "ready", offline, app state and presses to the cover; every load carries `intro=skip`.
- `src/Screens.tsx`: `FocusCatcher`, and "Can't connect." can fade in. `src/bridge.ts`: `screenReady` → `screen-ready`.
- `src/timer.ts`; `assets/image/htc_reveal_*_v1.webp` and `assets/audio/htc_reveal_chime_v1.m4a` (copies of `public/brand/web/`).
- Tests: `tests/tv-vega-reveal.test.ts` (new), `tests/tv-vega-app.test.ts`, `tests/tv-vega-contract.test.ts`.
- Docs: `native-tv-vega/README.md`, the hype plan's §8.

**5. Facts and traps.**
- **Vega gives a button to whatever has the focus**, and the shell can't take it back from the WebView. So the cover holds
  the focus (`FocusCatcher`) and the WebView gets it only once the cover is gone.
- `useTVEventHandler` can also report focus changes and volume; `REVEAL_BUTTONS` is the list that counts.
- A held OK that ended the reveal could still repeat into the page once the cover is gone. Not handled, not tested.
- With a dead network that Vega still reports as connected, the page never fails. The logo holds the full 15 s, then the
  screen is blank until Vega notices. The blank wait is older than this phase (Phase 13.1 measured up to 45 s).
- Leaving the app gives the cover a new `key`, so one caught mid-fade never comes back half transparent.
- The live site has no ready signal until Ship, so until then the cover lifts 4 s after the page loads.
- The shell's working folder can fall back to the main checkout between commands: use absolute paths.
- The app's first log lines after a launch often don't reach `loggingctl`.

**6. Build, run, test.** Commands are in `native-tv-vega/README.md` (now with screen video and Back from Home). Repo:
`npx vitest run` (11,882 passed, 13 skipped), `npm run lint`, `npx tsc --noEmit`, and `scripts/build.sh Release` all pass.

Checked on the Virtual Device (SDK 2.0.15159, Release, live site, venue `venue-hightop-test`). It ran a throwaway copy with
log lines and a **simulated** ready signal 0.5 s after the display loaded; the committed code was then built and opened once.

| Case | Result |
|---|---|
| Launch | Whole reveal, light exactly on the logo, chime plays; the next press reaches the page |
| Page that never signals (Connect) | Lifts 4 s after loading |
| Back from Home after a few seconds | Plays, moving about 0.05 s after the app is told it's back; the old screen never shows |
| Back after 5 min 8 s | Plays; the page reloads underneath with `intro=skip` |
| OK, and Back, over a ready page | Ends the reveal, nothing else |
| ☰ Reload, ☰ Change venue | No reveal |
| Network off, Vega knows it | Logo until the existing 10 s Wi-Fi grace ends, then "Can't connect." |
| Network off, Vega still says connected | Lifts at 15 s to a blank screen; the display loads when the network returns |
| Keep-awake | 9 minutes untouched after a reveal: 0 screensaver attempts. Control, on Home: it tried after 5 minutes |

**Not verified:** a real Vega stick (smoothness, sound, sleep and wake); the real page's signal through the Vega bridge on a
device (a unit test covers it with the real `lib/tvApp.ts`); Back before the page is ready (unit test only).

**7. Waiting on Andrew:** nothing.

**8. First steps for CR1.** `git diff main...feat/tv-logo-reveal`. Look hardest at ways the cover could stay up, a late
"ready" from the previous page, sound in the background, and Vega focus and keep-awake. Model / effort: Opus 5.6 / high.
