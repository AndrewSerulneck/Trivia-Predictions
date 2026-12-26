# Pick 'Em TV channel, Phase 5 handoff (the new screen), 2026-12-26

## For Andrew

The new Pick 'Em screen is built the way you approved it in the mockups. **Nothing is live yet**: it goes out with the rest of
the plan (Phase 9).

- **Before kickoff:** who the bar picked, or "No picks yet. Be the first." Never a dash where a score would go.
- **After kickoff:** the score, with names under each team. On a final, the right side says "got it right" in gold.
- **On the right:** your prize (or "10 points for every right pick"), and one large "Scan to pick" code in the same spot every time.
- It's the same screen on the Pick 'Em channel and when Auto rotates to it.

I checked seven versions of the screen in a browser at two TV sizes, and the code scanned correctly in every one. **Not seen on
a real TV** (that's Phase 10).

**Choices I made where the mockups didn't show a case.** Change any of them if you like:

- **"Got it right" follows the app's own grading,** so at a bar with point spreads it isn't just whoever scored more. Until the
  app has graded the game (a little after it ends), the line says "picked".
- **"Picks closed" shows only when your bar's cut-off has passed.** A game that isn't open yet says nothing, so nobody thinks
  they missed it.
- **A very long prize name** gets smaller letters and may be cut at the end.
- **Try demo's code** opens Pick 'Em without naming a bar, because the demo bar doesn't exist.

## For the next agent

### 1. Next phase

- **Phase 6, the countdown (Sonnet 5.6 / medium).** The slot is ready: the 44 px line under the code
  (`data-testid="pickem-under-qr"` in `TvPickEmBoard.tsx`). It now shows only "Picks open …" when nothing can be picked. The
  countdown fills it while `pickGame` is set. Use each game's `locksAt` and the `nowMs` prop; add no timer and no request.
- At zero, `boardTileOf` (`lib/tvPickEmBoard.ts`) should also stop asking "Be the first" and say "Picks closed". It doesn't
  take `nowMs` yet; give it one there.
- **Phase 7** (offer the app after a browser player's first pick, Sonnet 5.6 / medium) is independent.
- Out of scope for 6: anything server-side.

### 2. Starting state

- Branch `feat/tv-pickem-channel`, worktree `.claude/worktrees/tv-pickem`, from `origin/main` `21c6d6e2`. This phase is the
  newest commit (`git log -1`). **Nothing is pushed.** One push for the whole plan, in Phase 9.
- **`supabase/migrations/20261226150239_tv_scan_counts.sql` is still NOT applied** (Phase 4 handoff §2 has the steps).
- No migration, env var, deploy or data change in this phase.

### 3. Files

| File | What |
|---|---|
| `components/venue-screen/TvPickEmBoard.tsx` | Rewritten: four tiles, today's top three, prize card, "Scan to pick" code |
| `lib/tvPickEmBoard.ts` | The words and rules: `boardTileOf`, `pickEmTitle`, `pickedByLine`, `picksOpenText`, `scanGameOf`, `prizeCardOf`, `tileShowsDay`; the score flash now counts players under 10 picks |
| `lib/tvCarousel.ts` | `carouselHasOwnQr` includes `pick-em`, so the corner code is off on this slide |
| `components/venue-screen/TvCarousel.tsx` | Passes the new fields and the bar id (none for Try demo) |
| `lib/venueScreenCarousel.ts` | New: `nflWeek` label, `gradedRightSides` (from pick status, no extra read) |
| `lib/tvSportsRelevance.ts` | New board-game fields `picksClosed`, `rightSide` |
| `lib/tvPickEmPickable.ts` | Marks `closed` only when the bar's window shut |
| `lib/venueScreenCarouselShared.ts` | Frames updated (a `finals` frame added), `TV_DEMO_VENUE_ID` |
| `lib/venueScreenTiming.ts`, `lib/venueScreenDebug.ts` | `?mode=carousel-pickem-<frame>` (add `&slide=pick-em` to hold it) |
| `lib/tvAppDemo.ts` | Try demo shows the `midgame` frame, with the old games on the ticker |
| `docs/fire-tv-app-plan.md`, `TvAppDock.tsx` | D16 amended: this screen has its own code |

### 4. Facts and traps

- **The test `debugCarousel("sunday")` is unchanged** on purpose (`auto-golden.json`). Its games have no per-side counts, so
  `?mode=carousel` shows teams without pick numbers. Use the `carousel-pickem-*` modes to see the screen.
- **Frames' days and times are relative to now,** so a "Sunday" frame can read "Sat". Fixture only.
- **A live tile has little height to spare** with the top-three strip on (about 300 px). Its padding is smaller for that; check
  in a browser after adding anything to it.
- **A team code beside a spread is set smaller** (`teamSize`), or "MTSU +13.5" didn't fit.
- **`TV_PICK_POINTS`** repeats `PICKEM_POINTS_PER_CORRECT_PICK` (that module is server-only); a test keeps them equal.
- **Two large codes can overlap for 0.6 s** in the cross-fade between this slide and "Get the app" (only when Auto has nothing
  between them). "Get the app" and "Play Crowd Sourced" already did this.
- Counts don't animate (the plan said "may").
- **To check in a browser without secrets:** copy the worktree to a scratch folder leaving out `/node_modules`, `.env*`,
  `/.next`, `/.git`, `/native`, `/native-tv` (anchor them: `components/native` is needed), `cp -Rc node_modules`, and replace
  `app/tv-app/demo/page.tsx` there with a page that hands `applyVenueScreenDebugMode(...)` to `VenueScreenClient` with
  `poll={false}`. `/tv-app/*` is public.

### 5. Checks

```
npm run test
npm run lint
npx tsc --noEmit
npx vitest run tests/lib.tvPickEmBoard.test.ts tests/venue-screen-board-slides.test.ts
```

- In Chromium: seven frames × 1920×1080 and 1280×720, held (channel) and rotating (Auto): each code decoded to
  `play.hightopchallenge.com/go/<game>?v=<bar>`, one code per screen, nothing outside its tile, no page errors.
- **Not checked:** a real TV (distance, the 6-second score flash), the live server answer on this screen, a production build.

### 6. Open questions for Andrew

None block Phase 6. Apple's provider id (Phase 4) is still open.
