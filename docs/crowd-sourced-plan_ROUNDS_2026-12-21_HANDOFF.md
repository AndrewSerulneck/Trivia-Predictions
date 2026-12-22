# Crowd Sourced: rounds rebuilt with merged answers (2026-12-21)

**For Andrew:** the live game now plays 33 rounds (4 full games), built from the survey's answers so far with matching
answers combined. Seven thin rounds are held back. The question sheet matches the admin again.

**For the next agent**
- **Next phase:** S6, the two-week survey check (plan section 13), Sonnet 5.5 / low. First step: `npm run crowd-sourced:survey-status`.
- **Data:** imported to production with `crowd-sourced:import -- --write` (42 boards in the file: 33 play, 9 are switched off
  in the survey). Undo: copy `data/crowd-sourced/raw/boards-before-2026-12-21.json` over `data/crowd-sourced/boards.json`,
  then import with `--write`.
- **Only on Andrew's Mac, never committed (the repository is public, D148):** `boards.json`, `groupings.json` and `raw/`.
  Without `groupings.json` the merges are lost, so build only from the main checkout.
- **Code:** `hold` in `lib/crowdSourced/content/groupings.ts` and `boards.ts` (D147); `keepRounds` (was `keepDeletedRounds`) in
  `content/survey.ts` also keeps a switched-off question's round, which a `--survey` build used to drop (D131).
- **Merges** were made by hand by the agent, by `suggestPrompt`'s rule (only answers a player would call the same). Left off:
  explicit answers, two about AIDS and sexuality, and non-answers.
- **Trap:** cs-1075 is held and one of its answers is a person's name. Add it to `rejected` before lifting that hold.
- **Next build:** new spellings need new merges. Read every board; explicit answers keep arriving and the word list misses them.
- **Checked:** `npm run test`, `npm run lint`; a second import dry run shows no differences.
- **Branch:** `feat/crowd-rounds-merged-answers`, from `main`.
