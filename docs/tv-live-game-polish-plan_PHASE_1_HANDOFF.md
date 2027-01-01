# TV games polish — Phase 1 handoff (speed readout and lab check), 2027-01-01

## For Andrew

- **What changed:** inside the TV app you can now show a speed readout with the remote: open the menu, then press Up five
  times on the top row (within 3 seconds). The same again hides it. There is also a lab check that measures the TV screens
  on a computer, so later phases can show before and after.
- **Live?** No. Committed on `feat/tv-game-polish`, not pushed. It ships in Phase 9.
- **Needs you:** nothing.
- **First finding:** in the lab, a map question freezes for about 0.2 s as it appears (without a picture, about 0.04 s).
  Phase 2 is the fix.

## For the next agent

### Next: Phase 2 — small question pictures (Opus 5.6 / high)

Scope is the plan's "Phase 2" section. Out of scope: effects (Phase 3), polling (Phase 4), QR, empty channels.

### State

- Worktree `.claude/worktrees/tv-game-polish`, branch `feat/tv-game-polish`, cut from `origin/main` at `b29468f9`.
  Commits: the plan (`39cb53a2`) and Phase 1. Nothing pushed or deployed. No data touched, no migration.
- `node_modules` is installed in the worktree (`npm ci`). Its `package-lock.json` differs from the main checkout's, so
  don't share theirs.
- There is no `.env*` file here except `.env.example`. Keep it that way: the lab refuses to run otherwise.

### What was built

- `lib/tvPerf.ts`: `toggleTvPerf` (stores `tvperf` in sessionStorage and drops it from the address),
  `subscribeTvPerfFlags`, and `tvPerfMark(name, { screen: true })` for "the screen changed".
- `components/venue-screen/useTvMenu.ts`: `TV_PERF_UP_PRESSES` / `TV_PERF_UP_WINDOW_MS`. Counts only with the menu open,
  on the top row, no "Which game?" list, not a held button. The press that opens the menu doesn't count.
- `components/venue-screen/TvPerfReadout.tsx`: new rows `system` (`tvAppSystem` in `lib/tvApp.ts`: Vega's user agent says
  "Kepler"), `effects` (the canvas tier from `FxContext`), `worst since change`.
- `VenueScreenClient.tsx`: marks `question`, `reveal`, `break`, `final`, `blitz round` / `blitz results`, other modes by
  name, and `golive`. `TvQuestionMedia.tsx` marks `picture` on image load (Phase 2 step 5 moves it to after `decode()`).
- `scripts/tv-perf-lab.mjs`; baseline `docs/tv-live-game-polish-lab-baseline.json` (3 runs, median).
- Tests: `tests/venue-screen-tv-menu.test.ts` (shortcut), `tests/tv-perf-contract.test.ts` (system name).

### The lab

```
npm run build
node --import tsx scripts/tv-perf-lab.mjs --runs 3 [--out file.json] [--shots dir]
```

About 4 minutes. It starts `next start` on port 3107 and stops it. No database: the page uses the built-in venue
`brunswick-grove`, and the state API is mocked in the browser.

- **Differs from the plan:** it drives one page through the scenes in playing order with a mocked state API, not
  `?mode=` fixtures, so go-live and the transitions are real.
- Read `worstFrameMs` and `slowFrames` (over 25 ms) before `fps`: headless Chromium on this Mac draws at 120 a second.
- Run to run: worst frame within about 10–20 ms, `slowFrames` within about 8. Treat smaller differences as noise.
- The picture scene uses `/maps/geography-map-maine.svg` (3.6 MB). After Phase 2, point `PICTURE` at the converted file
  and add its credit through the manifest, and keep the old numbers for comparison.
- Rebuild before every run; it measures `.next`, not the source.

Baseline (worst frame ms / slow frames): go-live 59 / 47, question idle 35 / 26, reveal 34 / 20, round break 42 / 16,
question appearing 43 / 26, picture question 202 / 28, Blitz round 92 / 38, Blitz results 35 / 4.

### Verified

`npm run test` (12,549 passed, 13 skipped), `npm run lint`, `npx tsc --noEmit`, `npm run build`. In Chromium against
`next dev` with `?tvtest=1`: five Up presses show the readout, it survives a reload, five more hide it.

### Not verified, and small limits

- Nothing tried on a real stick (Phase 10).
- A readout switched on mid-screen shows `(-)` for the screen's name until the screen next changes.
