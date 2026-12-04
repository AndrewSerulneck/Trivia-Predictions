# Crowd Sourced: Phase 10 handoff (points, stats, account deletion; done 2026-11-30)

## For Andrew

Finished games now pay venue points: 20 for a win (both teams on a tie), 5 for playing to the end, at most three paid
games a day, and only the first game a day against the same people. The finish screen shows your points, the best answer
of the game, and "Share my win" for winners. Career stats, the activity list and the leaderboards count it.

- **Live?** Two database changes are applied to production: a new empty table, and one more game name allowed in share
  statistics. Nothing existing changed. The code isn't pushed and the game is still off, so nobody sees anything.
- **Checked:** ten phones finishing at the same instant, the same player finishing games at once, and an account deleted
  while being paid, on a real PostgreSQL 17. Nobody was ever paid twice or past the limit.
- **Added without being asked:** the Today/Week/Month/Year leaderboards. Without it these points would count only in "All time".
- **My calls, easy to change:**
  1. Putting the phone down for 45 seconds at the end counts as leaving: no points.
  2. "The same people" means everyone on the other side; one new person there and the game pays.
  3. The activity list gets a line for each paid game, with no phone alert.
- **Cost:** about 10 more small requests per ten-player game (about 2%), and under 5 MB of data a month at 100 games a day.
- **Needs you:** nothing.

## For the next agent

### 1. Next: Phase 9, tutorial and rules (Sonnet 5.5 / medium), then Phase 11 (Sonnet 5.5 / medium)
Phase 9: plan §11 and the Phase 8 handoff. Phase 11 needs 8, 9 and 10. Out of scope for both: prizes and game nights (13, 14),
questions and scoring (D26, D27).

### 2. Starting state
- Worktree `.claude/worktrees/crowd-sourced-points`, branch `feat/crowd-sourced-points`: one commit on `feat/crowd-sourced`
  at `e52e68be`. Not pushed; no PR (Batch A pushes once, after CR1). **Another session was building Phase 9**
  in `.claude/worktrees/crowd-sourced`, uncommitted, when this was written: don't start it again. Merge this branch into
  `feat/crowd-sourced` once that tree is committed (likely overlap: the plan, `CrowdSourcedGame.tsx`, `GameRoom.tsx`).
- `origin/main` has PR #72 (basketball labels), which this branch lacks.
- **Applied to production 2026-11-30** (`supabase db push`, dry run listed only these two):
  `20261130210400_crowd_sourced_points.sql`, `20261130210500_story_share_events_crowd_sourced.sql`. Checked without
  writing: the server reads the empty table and both functions answer; a browser gets `42501` on all three; every existing
  column the function uses is there. Undo: a new migration dropping the two functions and the table, and one restoring
  the old check on `story_share_events.game_type`.
- No data, env var, flag, deploy or paid call.

### 3. Decisions
Plan §2, D55–D62 (D50–D54 are left free for Phase 9). Nothing new from Andrew; D55 and D56 are the ones he might change.

### 4. Files
- `supabase/migrations/20261130210400_…`: `crowd_sourced_points_ledger`, `pay_crowd_sourced_points(game, user)`,
  `crowd_sourced_career(user)`.
- `lib/crowdSourced/points.ts` (numbers and words; a phone loads it), `lib/crowdSourced/server/points.ts` (`payGame`,
  `readCareer`, `CROWD_SOURCED_LEDGER`; never throws).
- `service.ts`: `apply` pays when a commit ends the game, beside the last broadcast; `viewGame` pays and answers `award` on
  a finished game. `summaryOf` gained `away` and `bestRound`.
- `engine.ts`/`types.ts`: `bestAnswer`, `bestRound`. `view.ts`: `best`, only at `complete`. `live.ts`: `GamePayload.award`.
- `components/crowd-sourced/useAward.ts`, `FinishPhase.tsx`; `words.ts` (`wonBy`, `bestAnswerWords`).
- `lib/careerStats.ts`, `CareerStatsPanel.tsx`, `lib/leaderboard.ts`, `lib/socialShare/shareGames.ts`.
- `package.json`: `test:account-deletion-sql` pointed at a missing folder and couldn't run; fixed.
- Tests: `scripts/test-crowd-sourced-sql.cjs` ("Points"), `tests/api.crowd-sourced.test.ts` ("the points"),
  `tests/crowd-sourced-career.test.ts` (new), and additions to the engine, screens, server contract, leaderboard, share
  and account deletion tests. The leak scanners allow the one best answer at the finish, worked out on their own.

### 5. Facts and traps
- **Points move only in the RPC.** The result comes from `crowd_sourced_games.summary`, never from a caller. Its row per
  seat is the once-only stamp. Locks, in order: the game row, one advisory lock per account (sorted), the users rows (sorted).
- `award` **missing** means "couldn't pay now, ask again"; `null` means nothing is owed (abandoned).
- Changing a number: `points.ts` **and** a new migration replacing the function (the contract test pins them equal).
- Payment is retried only by reads of that game (each phone asks at 0, 2 and 10 s). If all of those fail, nobody is paid:
  there is no sweep, and a game's state is emptied a day later, after which a read is a 404 and can't pay. The summary
  stays, so `select pay_crowd_sourced_points('<game id>', null)` still pays it, for the day it was played.
- A finish screen from before a deploy shows no points line; the server still pays.
- **For Phase 11:** the leaderboard has no Crowd Sourced filter ("all" only, as Squares). The notification links to
  `/crowd-sourced`; `resolveNotificationHref` isn't needed. The career section and leaderboard read already follow the
  switch, on in rehearsal too. `/active-games`' description doesn't name the game.
- **For Phase 14:** nothing here feeds prize progress, and a contract test says so.
- Rehearsal games at a hidden venue pay that venue's points like any other.
- Right after `db push` the API says the table doesn't exist for some seconds (its schema cache).
- Real PostgreSQL without Docker: `npm i embedded-postgres@17.12.0-beta.19 pg` in a scratch folder, run
  `node_modules/@embedded-postgres/darwin-arm64/scripts/hydrate-symlinks.js`, and give `setup` of the SQL script an
  `{ exec }` around a `pg` client.
- Don't copy or edit files while a mutation run is changing them: the browser copy caught one half-way here.
- `npm run test` and the server contract run the SQL script; 637 files in about a minute.

### 6. Verified / not verified
- 2026-11-30: `npm run test`, `npm run lint`, `npx tsc --noEmit`, `npm run test:crowd-sourced-sql`,
  `npm run test:account-deletion-sql`. All pass (637 files, 8626 passed, 13 skipped).
- **PostgreSQL 17.12, 24 connections:** 1,300 games. Eleven calls for one game at once (60 times); ten unpaid games of one
  player at once (30); the same two people's six games at once (30); one account at two bars (30); crossed teams in 12
  games at once (40); an account deleted during payment (40). No double pay, no cap passed, no deadlock. 1.3 ms a game.
- Broken on purpose 86 ways (43 in SQL, 43 in code). All caught by the tests or the race script, after adding tests, except one
  with no effect: the early "already paid" answer, which only saves time.
- `/verify` with the stand-in instead of production, Chromium and WebKit, at 390, 350, 320, 289 and 430 px: winner, loser,
  repeat opponents, a missing function (line goes after three tries, next read pays), a forfeit before a round, share sheet,
  rematch, the career page. No page errors, nothing under 12 px, nothing scrolls, buttons 44 px or more. A long name
  is cut with "…" before the answer is.
- Found by `/verify` and fixed: "Share my win" after a forfeit with no round played.
- **Not verified:** a payment on production (the game is off), real phones, the share picture on a phone, a screen reader.

### 7. Open questions
None that block. Andrew may want to change D55 or D56.

### 8. First steps
Merge this branch, run the three commands, then Phase 9's list in the Phase 8 handoff §8.
