# Crowd Sourced: CR1.2 handoff (unearned and missing points; done 2026-12-01)

## For Andrew

Fixed. The game is still off and nothing is pushed. One database change **is applied to production**; no game has ever been
played there, so it changed nobody's points.

1. **The same people can't be paid again by seating an extra phone.** A new player opposite makes it a new game only if they
   answered at least once. Two people alone are paid their first game of the day, as before.
2. **A game whose payment failed gets paid**, by the hourly cleanup or when a player next opens it, once, dated the day it
   was played.

Cost: no new job or call; the cleanup's one hourly call reads one small index more. Up to 20 extra calls only when payments failed.

**Needs you:** nothing for this phase. CR1.3 and CR1.5 await your OK.

## For the next agent

### 1. Next: CR1.3, answer ids and the word list (Sonnet 5.5 / high). Needs Andrew's OK
Plan §11 "CR1.3" (F7, F8). Out of scope: CR1.5, scoring, questions. CR2 (review of 13 and 14) was running in another chat, in
this same worktree, while this was done.

### 2. Starting state
- Worktree `.claude/worktrees/crowd-sourced-prize`, branch `feat/crowd-sourced-prize`: `a8d317b7` (code) on `9736adb4`, then this
  docs commit. Not pushed. CR2 has an untracked `tests/_cr2/`: not ours, leave it.
- **This belongs to batch A but sits on batch B's branch**, because the session had to work in this tree without switching
  its branch under CR2. Before batch A is pushed: in `.claude/worktrees/crowd-sourced`, `git merge --ff-only feat/crowd-sourced-cr14`,
  then `git cherry-pick a8d317b7` and the docs commit. Checked with `git merge-tree` against `42981830`: one conflict, in
  `scripts/test-crowd-sourced-sql.cjs` (the file list and `setup`: keep NEW_FACES, drop NIGHTS and PRIZES). The docs will conflict too.
  When batch B later merges batch A, the identical change is already there.
- **Migration `20261201140000_crowd_sourced_new_faces.sql` is applied** to `pkmxupsayzshvpirkaav` (2026-12-01). Checked after, read-only:
  both functions are the new ones, SECURITY DEFINER, executable by `service_role` only; the index exists; 0 games. Undo: a
  new migration holding the two functions of `20261130210400` and `20261130235000`, and dropping `crowd_sourced_games_complete_idx`.
- Its time stamp is before 13's `20261201150000` and 14's `20261201170000` on purpose, so those two, still not applied, stay in order.
- No env var, flag, deploy, paid call or production row.

### 3. Decisions
- "Execute CR1.2" from Andrew, 2026-12-01, is the OK, including "a player counts as a new opponent only if they answered".
- **Departure from step 1.** Taken literally ("new only if they answered") a first game against someone who never answers paid 0,
  which contradicts "two people alone are paid the first time" and probe J's expected 20, 0, 0. Built: unpaid when
  somebody opposite was already met that day **and** nobody new there answered. With no `answers` in the summary this is exactly
  the old rule. What it leaves: a silent phone that is the *only* opponent, and new, still makes a game. Typing one letter
  would get round the literal rule just as cheaply, and three paid games a day still caps it.

### 4. Files
- `supabase/migrations/20261201140000_crowd_sourced_new_faces.sql`: `pay_crowd_sourced_points`, `crowd_sourced_cleanup` (`unpaid`), index.
- `lib/crowdSourced/engine.ts` (`submit` counts), `types.ts` (`Seat.answers?`), `server/service.ts` (`summaryOf`; `viewGame` pays before `gone`).
- `lib/crowdSourced/server/cleanup.ts` (`cleanUpGames` → `{ closed, erased, paid, unpaid }`, `payUnpaid`), `app/api/cron/signup-sweep/route.ts` (log).
- Tests: `api.crowd-sourced` ("the points", five new), `api.cron.signup-sweep` (one), both contract tests, `scripts/test-crowd-sourced-sql.cjs`
  (new faces, "names the finished games nobody paid"), `tests/helpers/crowdSourcedServer.ts` (`rpc` without arguments).

### 5. Facts and traps
- `answers` counts accepted answers, right or wrong. A running game has none and reads as 0.
- `payGame(id, null)`: `null` is success, `undefined` is failure. A failure is logged per game (`points-failed`), and the
  cleanup logs one line with counts.
- Twenty games that can never be paid would hold up newer ones for at most a week. Not seen; not handled.
- The test that pins the points numbers now reads the new migration; the ledger's own pins still read `20261130210400`.
- To apply only your own migration from a tree that holds other people's pending ones: `git archive` the right branch's
  `supabase/` to a scratch folder, add your file, `supabase link` and `db push --dry-run` with `--workdir` there.

### 6. Verified / not verified
- 2026-12-01: `npm run test` (649 files, 8,959 passed, 13 skipped), `npm run lint`, `npx tsc --noEmit`, `npm run test:crowd-sourced-sql`,
  `npm run test:account-deletion-sql`. The four new-rule tests failed before the fix.
- New SQL broken on purpose in 17 ways: 16 caught; the 17th (the repeated `revoke`) changes nothing, as `create or replace` keeps grants.
- Production: `explain` uses `crowd_sourced_games_complete_idx`.
- **Not verified:** the cron on the deployed site; two payments on two real connections (PGlite has one; the locks are unchanged).

### 7. Open questions
None for this phase. Plan §10 question 0 for CR1.3 and CR1.5.

### 8. First steps
Once Andrew OKs CR1.3: carry this to batch A (§2), then plan §11 "CR1.3" and `docs/crowd-sourced-plan_CR1_PROBES.md` (C, C2, H).
