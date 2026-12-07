# Category Blitz six categories — CR1.2 handoff (F2, F3, F6, F8, 2026-12-06)

## For Andrew
The TV results screen no longer stretches one or two players into giant cards (rows keep the five-player size, top-aligned),
the round board grows a row instead of overlapping when a category name wraps, the tutorial example now matches the board
art (Sport / Archery), and the phone taglines use the right text size. Not live: committed locally on
`feat/category-blitz-six-tv`, not pushed. No database change. Left: CR1.3, CR1.4, Phase 4 (ship). Needs you: nothing.

## For the next agent (CR1.3, then CR1.4)
- **Worktree/branch:** `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/cbz-six-tv`, `feat/category-blitz-six-tv`; commits: Phase 1–3, CR1, CR1.1, CR1.2 (this). Nothing pushed; migration `20261207022212_…` unapplied.
- **Changed:** `components/venue-screen/TvBlitzResults.tsx` (`RESULTS_BOARD.rowHeight` = 208.8 canvas px; rows `shrink-0` with that height; board `overflow-hidden`), `TvLetterReveal.tsx` (row tracks `minmax(min-content, 1fr)`, columns unchanged), `components/venue/CategoryBlitzTutorialArt.tsx` (last answer Sport/Archery), `components/category-blitz/CategoryBlitzGame.tsx` (two taglines `text-footnote`). Tests: results contract (fixed row height), board contract (min-content rows, 70-char fixture), six-categories contract (tutorial categories ⊂ board art, no `text-sm` tagline, pool text ≤ 45 chars; the longest is 40).
- **Trap found:** fixed-height rows alone made the "Next round" screen shrink (fit 0.58–0.87) for ~2 s after load, because a transient extra row (exit/enter) overflowed the content. `overflow-hidden` on the board container fixes it; sampled fit stays 1 over 6 s. Don't remove it.
- **Verified:** screenshot loop in the scratchpad clone (`/private/tmp/claude-501/s/469422754083/scratchpad/cbz-shot`, :3111, now stopped; screenshots in `…/shots-res-cr12/`): results and next screens with 1, 2, 5 players at 1920×1080 and 1280×720, fit = 1; board with a 70-char name wraps to 3 lines, next row starts below it, no overlap, fit = 1. `npx tsc --noEmit` clean, `npm run lint` clean. Full `vitest`: all pass except **3 tests in `tests/api.crowd-sourced.test.ts`** ("same people… (F5)", "never answers", "third player answered") which fail on rerun too; they are Crowd Sourced points logic, untouched by this phase (not checked against a clean baseline).
- **Not verified:** real TV (Phase 5); F7 stays plausible/unverified.
- **Next:** CR1.3 on Opus 5.5 / low: add `and intermission_seconds = 180` to the migration's `where` (plan §CR1.3); do not apply it.
