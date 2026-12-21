# Fire TV app plan — Phase R2a handoff (Category Blitz on TVs)

## For Andrew

Category Blitz now shows on every venue display: the Hightop Challenge TV app (Fire OS and Vega) and the Display URL
in Silk. Whenever someone is playing, the TV shows the round (letter, 6 categories, timer), then the results and the
next-round countdown. Rules for who gets the screen are unchanged (D14). Live Trivia always wins, the pre-game's last
15 minutes win, and a round already in play keeps the screen from 60 to 15 minutes before Live Trivia.

- The "Get the app" QR now sits bottom-right on the Category Blitz breaks (never during a round), as on every other
  TV screen (D16). To fit it, the break board shows the **top 4** players instead of 5.
- Try demo (on the TV app's Connect screen) now ends with a Category Blitz round and its results.
- Super Bowl Squares and March Madness stay off, as you asked (R2b waits on you). Bingo (R1) waits too.
- **Cost:** only 9 Category Blitz rounds ran in the 7 days to 2026-12-10, so the TV's fast polling during rounds costs
  next to nothing. Each idle TV poll adds 2–3 small database reads. No new crons or paid calls.
- **No store release needed:** the TV apps load the website, so this goes live with the website deploy.
- **Left for you:** look at a real TV once during a round and its break (checklist below). The `/info` page still
  doesn't list Category Blitz as a TV screen; that waits until you say so.

## For the next agent

### 1. Next phase and scope
No phase of this plan follows R2a automatically. R2b (Squares and Bracket on TVs) and R1 (Bingo "Closest to Bingo")
run only when Andrew says go. `/info` R2 (advertise Category Blitz in the TV section,
`docs/info-page-fire-tv-plan.md` standing rules) is now allowed but waits on Andrew. Out of scope here: any store
release, Squares, Bracket, Bingo, `/info`.

### 2. Starting state
- Branch `feat/tv-category-blitz` from `origin/main` `1c0b1197` (after PR #84). Shipped in one PR because Andrew
  asked for it live (CLAUDE.md §Batch pushes: "Andrew asks for it live"). PR number and merge state are recorded in the
  plan's status line once known.
- No migration, no data change, no env var, no store build.

### 3. Decisions
- **D44** (Andrew, 2026-12-10): "Put category blitz on TVs so bars can show the display version on Hightop TV. Let
  everything else wait." → Category Blitz on every display (D26: no per-client flag); Squares and Bracket stay off.
- The corner QR goes on CB's results and next-round breaks (D16, already approved in D25); the break board drops to
  the top 4 so its rows end above the QR, like the Live Trivia round break caps its list at 7.

### 4. Files
- `lib/venueScreenTiming.ts`: new `VENUE_SCREEN_CATEGORY_BLITZ_ENABLED = true`; `VENUE_SCREEN_RESERVED_GAMES_ENABLED`
  (false) now covers only Squares and Bracket. New debug mode `category-blitz-results`.
- `lib/venueScreen.ts`: `selectVenueScreenState` takes `categoryBlitzEnabled?` (defaults to the constant; tests set it);
  `getVenueScreenState` peeks Category Blitz when it is on. Precedence comment updated.
- `lib/venueScreenDebug.ts`: `category-blitz` debug now has 6 categories; `category-blitz-results` shows a top-5
  leaderboard (the board shows 4).
- `components/venue-screen/VenueScreenClient.tsx`: `showsCornerQr` includes `category-blitz` when phase ≠ `round`.
- `components/venue-screen/TvAppDock.tsx`: exports `TV_APP_DOCK_LOW_REACH_PX` (44 + 210 design px).
- `components/venue-screen/TvBlitzResults.tsx`: `RESULTS_BOARD.rows` 4, row height 190 canvas px (was 209), computed
  so the last row ends 32 px above the QR; `boardBottom` / `dockTop` exported for the test.
- `lib/tvAppDemo.ts`: steps `blitz-round` (letter B, real pool categories) and `blitz-results`.
- Tests: `tests/lib.venueScreen-pregame.test.ts` (CB on today, D14 windows, switched-off case),
  `tests/lib.venueScreen-snatchphrase.test.ts` (mocks the CB peek; asserts the TV never drives CB),
  `tests/tv-app-contract.test.ts` (demo modes), `tests/venue-screen-carousel.test.ts` (QR on CB breaks, not on
  Squares/Bracket), `tests/venue-screen-category-blitz-results-contract.test.ts` (top 4, rows clear the QR).
- Docs: `docs/fire-tv-app-plan.md` (status, D44, R2 → R2a done + R2b reserved, standing rules),
  `docs/live-trivia-pregame-and-display-cleanup-plan.md`, `docs/crowd-sourced-plan.md`,
  `docs/info-page-fire-tv-plan.md`, `docs/category-blitz-six-categories-tv-plan.md` (top 4 note), `CLAUDE.md` row.

### 5. Facts and traps
- The TV path is peek-only for continuous venues (`peekCategoryBlitz`): a TV left on never keeps a round going (CB
  sleep rule, `tests/category-blitz-sleep-contract.test.ts`). For a venue opted **out** of continuous mode,
  `getCategoryBlitzInput` still calls `driveVenueCategoryBlitz` (the scheduled engine), unchanged from before D21.
- With the global room on, every venue's TV mirrors the shared room (`resolveCategoryBlitzRoomId`), so all TVs switch
  to Category Blitz whenever anyone plays anywhere.
- Polling: 1 s during a round, 4 s on breaks, `no-store` (only idle/squares/bracket responses are shared-cached).
- Browser check recipe: rsync the repo to the scratchpad without `/.git`, `/node_modules`, `/.next`, `.env*`, `/native`,
  `/native-tv` (anchor the excludes with `/`, or `components/native` is dropped too), symlink `node_modules`, run
  `npx next dev --webpack -p 3123` (Turbopack refuses a symlinked `node_modules`), open `/tv-app/demo`, press
  ArrowLeft once for the results step, twice for the round. No database needed.
- `npm run test` on this machine under load times out in unrelated suites (Crowd Sourced, Snatchphrase API, Speed
  Trivia scripts, bingo calibration); they pass when run alone. CI is the referee.

### 6. Verified
- `npx tsc --noEmit` clean; `npm run lint` clean.
- Venue screen, TV, Squares, Bracket and Category Blitz tests: 51 files, 570 tests pass.
- Browser (scratchpad, Try demo) at 1920×1080 and 1280×720: break board shows 4 rows ending above the QR; the round
  shows no QR. Screenshots were in the session scratchpad only.
- **Unverified:** a real TV during a live round (below); the cross-fade from a round into a break shows the QR at once
  while the round fades out (~0.5 s), which looked fine by reading but wasn't watched.

### 7. Real-TV check (Andrew, any Fire TV or the Silk Display URL)
1. Open Category Blitz on a phone at a venue whose TV is on. Within a few seconds the TV shows the round.
2. At the end of the round: "Round results", top 4, countdown bottom-left, QR bottom-right, nothing covers the QR.
3. The phone game is unaffected; after the last round and its break, the TV goes back to the carousel.

### 8. Recommended next step
Nothing in this plan is runnable without Andrew. If he says go: R2b (Sonnet 5.5 / high) or `/info` R2 (Haiku 5.5 / low,
`docs/info-page-fire-tv-plan.md`).
