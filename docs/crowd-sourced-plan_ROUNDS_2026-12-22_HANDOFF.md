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

## Same day: the rounds update themselves (D152)

**For Andrew:** new survey answers now go into the game once a day, early in the morning, without anyone doing anything. A
brand-new answer waits until someone has read it. Ask any agent to "review the waiting survey answers" when you like. 35 rounds play.
It costs well under a cent a day at today's pace.

**For the next agent**
- **Next phase:** see "Same day: launched" below. Out of scope: judging brand-new answers automatically.
- **How it works:** `signup-sweep` cron, 10:00 UTC → `refreshRounds()` (`lib/crowdSourced/server/refresh.ts`) → rules and earlier
  findings from `crowd_sourced_round_rules` → survey answers → new wordings to the game's judge (at most 200 a run, 60 s, inside its
  $2 daily cap) → `crowd_sourced_import_boards`. A game in progress keeps the rounds it started with. Pure rules: `content/refresh.ts`.
- **By hand:** `npm run crowd-sourced:refresh` (reads only; lists what waits), `-- --write` to run it now. The full review is plan §6.
- **Production, done:** migration `20261222162355_crowd_sourced_round_rules.sql` applied; 55 questions' rules saved; first update
  run (11 wordings matched, $0.0033); the 21 waiting ones reviewed and imported. cs-273 joined; cs-163 stays held ("None" was one
  of its answers, now rejected). A dry run afterwards shows no differences.
- **Undo:** `raw/boards-before-auto-2026-12-22.json` and `raw/groupings-before-auto-2026-12-22.json` (Andrew's Mac), imported as
  above. To stop the daily update, remove its line in `app/api/cron/signup-sweep/route.ts`; the migration's header has its own undo.
- **Traps:** right after a migration the API can say "Could not find the function" for a few seconds; run it again. `boards.json` on
  the Mac falls behind the database between imports, so always start from a fresh `survey-export`. A question switched off at the last
  import has no rules, so once switched back on it isn't updated until the next one.
- **Checked:** the real update on the real SQL with a stand-in AI (`tests/crowd-sourced-refresh.test.ts`), the cron hour, and
  production by hand. **Not yet seen:** the cron's own first run. Look for `[CrowdSourced] rounds changed=` in Vercel's log after
  2026-12-23 10:00 UTC.
- **Branch:** `feat/crowd-sourced-auto-rounds`.

## Same day: launched (D153)

**For Andrew:** Crowd Sourced is on for every bar, on the website and in both apps. The waiting survey answers were reviewed first.
**Needs you:** a yes to Phase 12.1 (report and block, then correcting what we told Apple and Google), and one game on real phones.

**For the next agent**
- **Next phase:** 12.1 (Opus 5.6 / high), plan "Phase 12.1", once Andrew says yes. First step: `node
  native/scripts/store-release.cjs asc-status` to see whether iOS 2.0.2 is still in review.
- **The switch:** `NEXT_PUBLIC_CROWD_SOURCED_ENABLED=true` in Vercel production, built in by PR #115's merge. **Rollback:** agents can't
  remove it; `vercel env update` it to `false`, then redeploy. Game nights and Prizes stay off (`NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED`).
- **Review:** four waiting answers read, one filler and one non-answer rejected, plus "Creepy Uncle" taken out of cs-786. **Later that day Andrew put it back** ("we like funny answers"): it plays.
- **`/info` picture retaken** (`crowd-sourced-v3.webp`): the old one showed wording that is no longer in the game.
- **Gate not met, by his choice:** 35 rounds of 40, no rehearsal games, nothing tried on real phones. Watch Vercel's log for
  `[CrowdSourced] cas-exhausted` and `ai-judge-failed`. Cost and usage check about 2027-01-05 (plan §8).
