# Category Blitz six categories — Phase 2 handoff (2026-12-06)

## For Andrew

- **What changed:** the TV round board is rebuilt for 6 categories. One column of six big rows beside a huge letter
  (440 px glyph) with a big countdown (200 px digits) under it. Category text is 80–88 px on the 2304×1296 canvas,
  which is about **67–73 px on a 1080p TV** (was 36 px, about 30 px on the TV). The headline "Twelve categories. One
  letter.", the "Your letter" and "Seconds" labels are gone. The shared header shrinks to a slim strip during Category
  Blitz so the board gets the room. The last 10 seconds turn the timer amber (one accent; the old second red stage is gone).
- **Live?** No. Committed on `feat/category-blitz-six-tv` on this Mac only. Nothing pushed, nothing deployed, database unchanged.
- **Checked:** screenshots at 1920×1080 and 1280×720 with the longest real category names. Nothing shrinks or clips.
  A 12-category round that started before the deploy still renders (two smaller columns).
- **Left:** Phase 3 (results screen), code review, ship.
- **Needs you:** nothing now. Phase 5 (you at a real TV) is the true legibility test.

---

## For the next agent (Phase 3 — TV results / break screen, Sonnet 5.5 / medium)

### 1. Goal and scope
`components/venue-screen/TvBlitzResults.tsx` (rows 32 px, scores 25 px, countdown 108 px today): **top 5 only**,
names and scores **≥ 80 canvas px** (the plan says ≥ 64 "px"; see §5 on units, 64 canvas px = 53 TV px at 1080p, so
prefer ≥ 72), countdown to next round **≥ 180 px**, drop secondary labels a viewer can't read at distance. Same
screenshot stop condition as Phase 2, with 5 long usernames. Out of scope: round board (done), rules/timing, migration.

### 2. Starting state
Worktree `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/cbz-six-tv`, branch
`feat/category-blitz-six-tv`. Commits: Phase 1 (`1a94a53c`) + Phase 2 (this commit, local, **not pushed**). Don't touch
the main checkout (another agent's branch with uncommitted work). Database unchanged; the migration
`supabase/migrations/20261207022212_category_blitz_six_categories_one_minute.sql` is written, not applied (Phase 4).
Undo SQL is in the Phase 1 handoff §6.

### 3. Decisions (don't re-ask)
D1–D5 as in the plan (D2 = 120 s break). Phase 2 calls of mine: one accent only (the last 10 s turn amber; the red
stage and its colour are removed); no in-panel "Category Blitz" label (the header pill names the game); the round
number / total props (`roundNumber`, `totalRounds`) are removed from `TvLetterReveal` (nobody passed them).

### 4. Files changed (Phase 2)
- `components/venue-screen/TvLetterReveal.tsx` — rebuilt body. New exports: `BOARD` (all board geometry: padding,
  tile 580, glyph 440, timer 400 / digits 200, `categoryPx` short 88 / long 80 / crowded 48, `shortNameChars` 28,
  `singleColumnMax` 6) and `categoryFontPx(categories)`. Layout: `AutoScaleToFit` content is a flex row: left column
  (letter tile on top, `TimerRing` at the bottom, `justify-between`), right `motion.ol` grid, one column with
  `repeat(n, minmax(0,1fr))` rows so six rows share the height; > 6 rows → two columns (`gridAutoFlow: column`). The slam's
  `REST`/`CENTER`/`TRAVEL` come from `BOARD` and `PANEL_HEIGHT = 1188`; if the header height changes, update `PANEL_HEIGHT`.
  Stinger, `useFx`/`useFxMoment` keys, EdgeGlow (≤ 5 s) and ring heartbeat (≤ 5 s) are unchanged.
- `components/venue-screen/VenueScreenClient.tsx` — `VenueTitle` takes `compact` (logo `size-14`, `py-3`, name
  `text-4xl`); passed as `compact={state.mode === "category-blitz"}`, so it applies to the **results screen too**:
  the Phase 3 panel is also 2304 × 1188 canvas px (header + bar = 108).
- `tests/venue-screen-category-blitz-board-contract.test.ts` (new, 8 tests), `tests/venue-screen-category-blitz-components.test.ts`
  (round test no longer expects "Category Blitz"/"Your letter"), `scripts/verify-venue-screen-overflow.mjs` (+ a
  6-category fixture; the 12-category fixtures stay as "round started before the deploy").

### 5. Facts and traps
- **Units.** The screen is a fixed **2304×1296 canvas** scaled to the TV: × 0.833 at 1920×1080, × 0.556 at 1280×720.
  "Design px" in the plan = canvas px. Phase 2's 80 px rows are 66.7 TV px at 1080p and 44.4 at 720p, so they pass
  the plan's TV-pixel bars (≥ 60 / ≥ 40). `TvLetterReveal`'s old comment said "1920×1080" — wrong, the panel is 2304 wide.
- Worst case (six two-line names at 80 px) uses the full panel height with ~10 px to spare; row padding is small on purpose.
- `TvAppCorner` / ticker never show on a Category Blitz screen already (D16, `docs/live-trivia-pregame-and-display-cleanup-plan.md`);
  the "chrome" that needed quieting was the header only.
- The `grep` in this shell is a wrapper; use `/usr/bin/grep`. `cp -cR` (APFS clone) copies node_modules in ~9 s; a
  symlinked node_modules breaks Turbopack ("points out of the filesystem root").
- The old 12-category overflow fixtures in `verify-venue-screen-overflow.mjs` need a seeded dev DB; not run this phase.

### 6. Build / test / verify
From the worktree: `npm run test`, `npm run lint`, `npx tsc --noEmit`. Results: 663 test files pass (9,347 tests), lint clean, tsc clean.
**Screenshot loop (how it was done, reusable for Phase 3):** `git clone` the worktree into the scratchpad
(`/private/tmp/claude-501/s/469422754083/scratchpad/cbz-shot`, no `.env.local`), `cp -cR` node_modules in, copy the
changed files over, replace `app/venue/[venueId]/screen/page.tsx` with a page that renders
`<VenueScreenClient venueId="h" initialState={fixture} intro={false} />` (no DB), `npx next dev -p 3111` (not :3000),
and run `shot.mjs` (Playwright; routes `**/api/venue-screen/state**` to the fixture, 4.5 s wait, prints font px × scale,
`data-auto-scale-to-fit`, row rects; env `F`, `S`, `OUT`, `WAIT`). Fixtures: long6, mix6, short6, long12, w, res (5 long
usernames; **the results fixture rendered but wasn't measured** — Phase 3 should extend `shot.mjs`). The scratchpad can be cleared by a reboot; recreate from this description.
Screenshots: `/private/tmp/claude-501/s/469422754083/scratchpad/shots/{long6,mix6,short6,long12,w,res}-{1920x1080,1280x720}.png`
(+ `shots-urg/` at 8 s left). Results: every fixture `fit = 1` (no shrink) and nothing clipped at both sizes;
smallest category 80 canvas px (long names) / 88 (short) = 66.7–73 TV px at 1080p, 44–49 at 720p; letter glyph 440,
digits 200. The slam's start position was verified by geometry (computed travel 798×280 canvas px vs the measured
tile-to-centre offset), not by a captured mid-flight frame. **Not verified:** a real TV (Phase 5), the slam animation by eye,
`verify-venue-screen-overflow.mjs` run.
The dev server on :3111 was mine and has been stopped.

### 7. Open questions for Andrew
None new. (Still optional from Phase 1: trim the die hold by ~0.35 s.)

### 8. Recommended first steps (Phase 3)
Read `TvBlitzResults.tsx` and `CategoryBlitzIntermissionScreen.tsx`; apply the same pattern (constants object, one
accent, no small labels, opaque dark rows, near-white text). Keep the `roundId:results` winner shine/burst
(`tests/venue-screen-game-moments-contract.test.ts`). Extend `shot.mjs` for the `res` fixture, then commit locally. Don't push.
