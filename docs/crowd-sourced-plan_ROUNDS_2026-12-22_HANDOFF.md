# Crowd Sourced: rounds refreshed (2026-12-22)

**For Andrew:** the game now has 34 rounds, all from real survey answers. The ChatGPT batch isn't in it. The game is still
switched off for the public until you say go.

**For the next agent**
- **Next phase:** 12 (Sonnet 5.5 / medium). First step: read whether Andrew wants a rehearsal first or the switch now
  (`NEXT_PUBLIC_CROWD_SOURCED_ENABLED`, not set in Vercel; needs a redeploy). His launch gate is 40 rounds and 30 rehearsal
  games; neither is met, so launching early is his call.
- **Data:** imported to production from 1,694 survey answers: cs-1075 added, 33 rounds updated, none switched off. 43 boards in
  the file, 34 play, 9 are switched off in the survey. A second dry run shows no differences.
- **Undo:** copy `data/crowd-sourced/raw/boards-before-2026-12-22.json` over `data/crowd-sourced/boards.json`, then
  `npm run crowd-sourced:import -- --write`. Merges before this build: `raw/groupings-before-2026-12-22.json`. Both on Andrew's Mac only.
- **34 is the most D147 allows today.** Every held tranche 1 round was checked again, and no question in tranches 2 to 4 has 8
  answers with two shared. cs-635 and cs-414 have three shared answers but need a fourth answer.
- **Never import** `~/Downloads/question-responses*`: simulated by ChatGPT (D150).
- **Checked:** the content tests pass. No code changed for the rounds.

## Same day: simpler game screens (D12)

**For Andrew:** the phone and the TV now show the question on its own, and a found answer shows its points.

**For the next agent:** `lib/crowdSourced/words.ts`, `view.ts`, `TvCsRound.tsx`, `TvCsHowTo.tsx` ("Guess what most people said") and
the tutorial's practice card. The player's own line in Closing Time now shows the doubled points, like the card beside it. Full tests, lint and typecheck pass; every
phone moment (`/crowd-sourced?moments`) and six TV scenes checked in a browser. Branch `feat/crowd-sourced-screen-words`.
Next: Phase 12, first step as above.
