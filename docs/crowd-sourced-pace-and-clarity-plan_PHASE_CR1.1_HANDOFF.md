# Crowd Sourced pace & clarity — CR1.1 handoff (team names the word lists can read)

**For Andrew:** the accented and look-alike spellings of swear words found in the review are now refused as team names.
Not live yet (it ships with the rest). One side effect: a name with a letter outside plain or accented a–z ("Søren",
Russian, Greek) gets "Keep it clean." Say if that should read differently.

**For the next agent (2026-12-20, Sonnet 5.5):** changed `lib/crowdSourced/teamName.ts` (`readableLetters`;
`shapeTeamName` keeps only readable letters and digits 0-9), `lib/crowdSourced/server/teamName.ts` (`cleanTeamName`
refuses unreadable letters as `blocked`, and checks the unaccented and singular forms),
`lib/crowdSourced/content/contentLine.ts` (`latinLetters` exported, unchanged) and
`tests/crowd-sourced-team-names.test.ts`. New tests failed first (8), then passed. `npm run test` 10,379 passed, 13
skipped; lint and `tsc --noEmit` clean. No browser run: no screen changed, and both phone boxes were read to confirm they
send the typed text unchanged. No migration, data or env change. Committed on `feat/crowd-sourced-pace-clarity`, not
pushed. `data/crowd-sourced/boards.json` stays untracked. Next: **CR1.2** (Sonnet 5.5 / medium), steps in the plan; it
waits on Andrew's OK. Then CR1.3 (Opus 5.5 / high), then Ship.
