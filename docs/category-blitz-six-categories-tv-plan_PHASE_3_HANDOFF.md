# Category Blitz six categories — Phase 3 handoff (2026-12-06)

## For Andrew

- **What changed:** the TV results / break screen is rebuilt. Top **5** only. Names and scores are 80 px on the
  2304×1296 canvas (about **67 px on a 1080p TV**, was 32 / 25), rank numbers 88, the countdown to the next round **220 px**
  (was 108). Gone: the letter recap tile, the "Category Blitz · Round N" label, the small "Next letter in / Starting in"
  caption, the ▲▼ movement chips and "+N" round scores (never shown in production: nothing passed them). Titles are
  "Round results" and "Next round". One accent: 1st place amber, 2nd/3rd stay fuchsia/violet; the countdown turns amber
  in the last 10 s (the red stage is gone).
- **Live?** No. Committed locally on `feat/category-blitz-six-tv`. Nothing pushed, deployed, or applied to the database.
- **Checked:** screenshots at 1920×1080 and 1280×720 with five long usernames (up to 23 characters) and 5-digit scores,
  both the results and the next-round phase: nothing shrinks, clips or truncates.
- **Left:** code review (CR1), ship (Phase 4), your real-TV look (Phase 5), close-out (Phase 6).
- **Needs you:** nothing now.

---

## For the next agent (CR1 — code review of Phases 1–3, Opus 5.5 / high)

### 1. Goal and scope
Run `/code-review high` on `feat/category-blitz-six-tv` against `main`. Focus (plan §CR1): a round in progress across the
deploy, letter-die reveal vs the 60 s round, the continuous engine's next-round timing with the new interval, TV fit
(round board + results). Each verified finding becomes a remedial phase `CR1.1…` in
`docs/category-blitz-six-categories-tv-plan.md` (findings table, phase row with model/effort, phase details with the
failing test first); doing them waits for Andrew's OK unless it's a live-harm finding. Out of scope: fixing them unasked, pushing.

### 2. Starting state
Worktree `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/cbz-six-tv`, branch
`feat/category-blitz-six-tv`: Phase 1 `1a94a53c`, Phase 2 `d7b38a64`, Phase 3 (this commit). **Not pushed.** The main
checkout is another agent's branch with uncommitted work: don't touch it. Database unchanged; migration
`supabase/migrations/20261207022212_category_blitz_six_categories_one_minute.sql` written, not applied (Phase 4, after
the code is live). Undo SQL: Phase 1 handoff §6.

### 3. Decisions (don't re-ask)
D1–D5 in the plan (D2 = 120 s). Phase 3 calls: top 5 via `maxRows` default = `RESULTS_BOARD.rows`; removed `roundNumber`,
`totalRounds`, `roundScore`, `previousRank` from the component's types (nobody passed them); names/scores 80 canvas px
(plan said ≥ 64; 80 = 67 TV px at 1080p, 44 at 720p); winner shine/burst kept.

### 4. Files changed (Phase 3)
- `components/venue-screen/TvBlitzResults.tsx` — rebuilt. New export `RESULTS_BOARD` (all geometry: rows 5, padding,
  leftWidth 620, titlePx 76, digitsPx 220, rankPx/namePx/scorePx 88/80/80). Layout inside `AutoScaleToFit`: flex row —
  left column (title top, countdown bottom, `justify-between`), right column five equal-height opaque rows
  (`flex-1`). `PHASE_COPY` → `PHASE_TITLE`. Kept: `roundId:results` `useFxMoment`, `OneShotShine`, `winnerRowRef`
  burst, late-mount guard, `scoring` phase (never emitted by the backend; its text is now 80 px "Checking every M answer").
- `tests/venue-screen-category-blitz-results-contract.test.ts` (new, 4 tests); `tests/venue-screen-category-blitz-components.test.ts`
  (intermission/results expectations: "Next round", no "Starting in", no "Category Blitz" label).
- `CategoryBlitzIntermissionScreen.tsx` unchanged (passes only leaderboard, letter, seconds, roundId).

### 5. Facts and traps
- The countdown digits need `lineHeight: 1.15`: at 0.9 the glyph ink overflowed the line box by ~51 px, `AutoScaleToFit`
  read the overflow and shrank the whole panel to 0.99. If you resize the digits, re-run the fit check.
- The panel is 2304×1188 canvas px (header strip is compact on the Blitz screen, Phase 2). Five rows share ~1108 px
  height (~200 each), so a row never constrains the 80 px text.
- `grep` in this shell is a wrapper; use `/usr/bin/grep`. `sed -i` needs `''` on macOS: use python for edits.
- The results board's name column fits ~25 characters at 80 px; longer names truncate with an ellipsis (none did in the test set).

### 6. Build / test / verify
From the worktree: `npm run test` (664 files, 9,351 tests pass), `npm run lint`, `npx tsc --noEmit` (results in the
Phase 3 commit message / see "Verified" below). Screenshot loop = Phase 2 handoff §6; scripts live in the scratchpad
clone `/private/tmp/claude-501/s/469422754083/scratchpad/cbz-shot` (`shot-res.mjs` measures results/next at both sizes,
`dbg.mjs` prints scroll overflow). Screenshots: `/private/tmp/claude-501/s/469422754083/scratchpad/shots-res/{results,intermission}-{1920x1080,1280x720}.png`.
Measured: fit = 1, no overflow, no ellipsis; sizes: title 76, digits 220, rank 88, names/scores 80. The :3111 dev server was mine and is stopped.
**Not verified:** a real TV (Phase 5); the row cascade / winner burst by eye; `scripts/verify-venue-screen-overflow.mjs`.

### 7. Open questions for Andrew
None new. (Optional from Phase 1: trim the die hold ~0.35 s.)

### 8. Recommended first steps
Read the three phase handoffs, then `/code-review high`; write remedial phases per CLAUDE.md; commit locally; don't push.
