# TV logo reveal: CR1.3 handoff (2026-12-29)

**For Andrew:** on Vega sticks, a button held down while the logo ends no longer opens the menu, presses something on the
screen or closes the app. A chime that gets ready too late is now cleaned up. All five review findings are fixed. Nothing
is live yet. Next is Ship, and it needs nothing from you.

**For the next agent.** Changed, in `native-tv-vega/src/`:
- `revealGate.ts`: `press(button, now)`, `release(button)`, `holdEndsAtMs()` and `back(now)` replace `press(isBack)`. A
  button the cover took does nothing more until its release, another button, the app leaving, or 5 s after the press
  (`REVEAL_HOLD_LIMIT_MS`). A Back within 600 ms of the cover going is ignored (`REVEAL_BACK_GUARD_MS`).
- `useRevealCover.ts`: `holding` in what it returns, and the 5 s timer.
- `App.tsx`: `keepsFocus` decides who has the remote. `FocusCatcher` moved here from `LogoReveal.tsx`, so it can outlive the
  cover. "Can't connect." and the Menu always take the focus from it.
- `chime.ts`: `ring()` with no player ready releases it, so a late one is freed.

Tests: `tests/tv-vega-reveal.test.ts` and `tests/tv-vega-app.test.ts`; 10 failed first.

Verified on the Virtual Device (SDK 2.0.15159, Release), with a throwaway copy that logged events and sent a simulated
"ready" 0.3 s after each load, because the live site doesn't send one until Ship:

| Case | Result |
|---|---|
| ☰ held 2.5 s over the logo | 11 repeats ignored; a new ☰ press asks the page |
| OK held 2.5 s over the logo | The page gets no key; a new OK press reaches it |
| Back about 0.2 s after the logo went, then again 2 s after | The first is ignored, the second asks the page |
| Back from Home, then OK held 1.5 s over the logo | The page gets no key; a new OK press reaches it |

The late chime is covered by a unit test only. `npx vitest run` 11,896 passed, 13 skipped; `npm run lint`,
`npx tsc --noEmit` and `native-tv-vega/scripts/build.sh Release` pass. The committed code was built and opened once; that
build is on the Virtual Device and in the build folder. **Not verified:** a real Vega stick.

Known and left alone: a button held for over 5 s acts again; an OK held as "Can't connect." appears may press Retry once
(harmless).

Branch `feat/tv-logo-reveal`, worktree `.claude/worktrees/tv-logo-reveal`, committed locally, nothing on it pushed. No data,
env, cron or version change: Vega is still 1.1.2, Fire OS 1.1.1 / vc6.

**Next:** Ship (Sonnet 5.6 / medium), as in the plan's "CR1, Ship": update from `main`, run the tests, push once, one PR, one
CI wait, merge, then check the live display. The website must be live before the store builds. Then Phase 5, which needs
Andrew at his Fire Stick, and Release.
